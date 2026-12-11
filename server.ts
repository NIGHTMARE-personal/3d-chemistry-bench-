import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEEP_MODEL = 'gemini-4-hydrogen';
const FAST_GRADER_MODEL = 'gemini-3.1-flash-lite';

class ApiConfigError extends Error {
  status = 400;
  code = 'API_KEY_MISSING';
  constructor(message: string) {
    super(message);
    this.name = 'ApiConfigError';
  }
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new ApiConfigError(
      'Gemini API key is not configured. Add GEMINI_API_KEY to your .env file or runtime environment.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'chembench-3d/1.0',
      },
    },
  });
}

function formatLabContextBlock(ctx: Record<string, unknown>): string {
  const reagents = Array.isArray(ctx.reagents)
    ? ctx.reagents
        .map((r: Record<string, unknown>) => `${r.name} (${r.formula}, ${r.volumeMl} mL)`)
        .join(', ')
    : 'None';

  return [
    ctx.workspaceMode ? `Lab Workspace Mode: ${String(ctx.workspaceMode)}` : null,
    `Active Glassware: ${String(ctx.tubeLabel ?? 'Test Tube')}`,
    ctx.saltSampleLabel ? `Solid/Dissolved Salt Sample: ${String(ctx.saltSampleLabel)}` : null,
    `Reagents Inside: ${reagents || 'Empty'}`,
    `Current Temperature: ${String(ctx.temperatureC ?? 25)}°C`,
    `Bunsen Burner: ${ctx.burnerActive ? `ACTIVE (${String(ctx.burnerMode)} flame)` : 'OFF'}`,
    `Tube Currently Held Over Flame: ${ctx.isHeatingActiveTube ? 'YES' : 'NO'}`,
    `Reaction Status: ${String(ctx.reactionStatus ?? 'NO_REACTION')}`,
    ctx.reactionName ? `Matched Syllabus Reaction: ${String(ctx.reactionName)}` : null,
    ctx.productSummary ? `Observed Product/Status: ${String(ctx.productSummary)}` : null,
    ctx.commonIonWarning ? `COMMON ION PROTOCOL WARNING: ${String(ctx.commonIonWarning)}` : null,
    ctx.kspSummary ? `Solubility Equilibrium (Q_ip vs K_sp): ${String(ctx.kspSummary)}` : null,
    ctx.activeFlameSummary ? `Recent Flame Test Observation: ${String(ctx.activeFlameSummary)}` : null,
    ctx.titrationSummary ? `Volumetric Titration State: ${String(ctx.titrationSummary)}` : null,
    ctx.molecularSummary ? `3D Molecular X-Ray State: ${String(ctx.molecularSummary)}` : null,
    ctx.waitingForHeat
      ? `Thermal Gate: Waiting for heat (minimum threshold ${String(ctx.minTempC ?? 60)}°C)`
      : null,
    `Last Student Action: ${String(ctx.lastAction ?? 'Inspecting workbench')}`,
  ]
    .filter(Boolean)
    .join('\n');
}

function parseErrorPayload(err: unknown): { status: number; code: string; message: string } {
  if (err instanceof ApiConfigError) {
    return { status: err.status, code: err.code, message: err.message };
  }

  const rawMsg = err instanceof Error ? err.message : String(err ?? 'Unknown error');
  const statusProp =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : NaN;

  if (statusProp === 429 || /RESOURCE_EXHAUSTED|429|rate limit|quota/i.test(rawMsg)) {
    return {
      status: 429,
      code: 'RESOURCE_EXHAUSTED',
      message:
        'Gemini API rate limit or quota reached (429). Wait a few seconds and retry, or check billing quota on your GEMINI_API_KEY.',
    };
  }

  if (
    statusProp === 401 ||
    statusProp === 403 ||
    /PERMISSION_DENIED|API_KEY_INVALID|invalid api key/i.test(rawMsg)
  ) {
    return {
      status: statusProp === 403 ? 403 : 400,
      code: 'API_KEY_INVALID',
      message:
        'Gemini API key was rejected. Verify GEMINI_API_KEY in your .env or runtime environment configuration.',
    };
  }

  if (statusProp === 404 || /NOT_FOUND|model.*not found/i.test(rawMsg)) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: `Requested Gemini model was not found: ${rawMsg}`,
    };
  }

  let cleanMsg = rawMsg;
  if (rawMsg.trim().startsWith('{')) {
    try {
      const parsedJson = JSON.parse(rawMsg) as { error?: { message?: string }; message?: string };
      if (parsedJson.error?.message) cleanMsg = parsedJson.error.message;
      else if (parsedJson.message) cleanMsg = parsedJson.message;
    } catch {
      // keep rawMsg
    }
  }

  if (statusProp === 503 || /UNAVAILABLE|503|high demand|overloaded/i.test(cleanMsg)) {
    return {
      status: 503,
      code: 'MODEL_OVERLOADED',
      message: 'Gemini model is temporarily busy (high demand). Please click again in a moment.',
    };
  }

  return {
    status: Number.isFinite(statusProp) && statusProp >= 400 ? statusProp : 500,
    code: 'GEMINI_UPSTREAM_ERROR',
    message: cleanMsg || 'Unexpected error communicating with Gemini API.',
  };
}

async function withTransientRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const parsed = parseErrorPayload(err);
      const retryable = parsed.status >= 500 && parsed.status < 600;
      if (!retryable || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 650 * attempt));
    }
  }
  throw lastError;
}

function safeJsonParse<T>(raw: string | undefined, fallbackError: string): T {
  const cleaned = (raw ?? '').trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  if (!cleaned) {
    throw new Error(fallbackError);
  }
  return JSON.parse(cleaned) as T;
}

function isValidLabContext(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && Array.isArray((value as { reagents?: unknown }).reagents);
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  // 1. Failed Experiment Diagnostician (gemini-4-hydrogen + JSON schema)
  app.post('/api/tutor/diagnose', async (req: Request, res: Response) => {
    try {
      const { labContext } = req.body ?? {};
      if (!isValidLabContext(labContext)) {
        res.status(400).json({ code: 'INVALID_REQUEST', message: 'Missing valid labContext.' });
        return;
      }

      const ai = getAiClient();
      const contextText = formatLabContextBlock(labContext);

      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: DEEP_MODEL,
          contents: [
            'Diagnose why this Class 12 NCERT / MP Board chemistry experiment did not produce a completed reaction.',
            '',
            'LIVE LAB SNAPSHOT:',
            contextText,
          ].join('\n'),
          config: {
            systemInstruction: [
              'You are a strict, analytical Class 12 NCERT & MP Board Organic, Inorganic Salt Analysis, and Physical Chemistry Lab Mentor.',
              'Zero fluff, zero generic praise. Explain from first principles why nothing happened, why activation has not occurred yet, OR why a Common Ion Effect protocol violation occurred.',
              'If a COMMON ION PROTOCOL WARNING is present (such as adding NH4OH without NH4Cl in Group III/V or H2S without dil. HCl in Group II), focus your entire diagnosis on the Common Ion Effect (Le Chatelier suppression of [OH-] or [S2-]), Q_ip vs K_sp selectivity, and premature precipitation of higher-group ions.',
              'For organic mixes, cite concrete physical chemistry truths: steric hindrance, bond dissociation energy, sp2 C-Cl partial double-bond character, absence of an oxidizable aldehydic C-H bond, lack of a good leaving group, missing catalyst, or insufficient thermal activation energy.',
              'For Volumetric Redox Titration traps, explain the exact electrochemistry/kinetics: (a) missing dil. H2SO4 causes MnO4- (+7) to stall at muddy brown MnO2 (+4, 3e- instead of 5e-); (b) dil. HCl is oxidized by KMnO4 to Cl2 gas because E°(MnO4-/Mn2+) = +1.51 V > E°(Cl2/Cl-) = +1.36 V; (c) conc. HNO3 competes as an oxidizing agent; (d) Oxalic acid below 55°C stalls due to high activation energy Ea until heated to 60-70°C and Mn2+ autocatalyst forms; (e) heating Mohr salt above 42°C prematurely oxidizes Fe2+ to Fe3+ via atmospheric O2.',
              'In Unknown Salt Practical Exam mode, NEVER reveal or guess the hidden salt identity—teach only the chemistry principle and next systematic reagent.',
              'Keep every point concise and dense (1-2 sentences each). Provide 2 to 3 physicalChemistryReasons and a crisp 1-line actionable fixItHint.',
            ].join(' '),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: {
                  type: Type.STRING,
                  description: 'Sharp 6-12 word physical chemistry verdict explaining why no reaction occurred.',
                },
                physicalChemistryReasons: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      factor: {
                        type: Type.STRING,
                        description: 'Physical chemistry principle (e.g., Bond Dissociation Energy, Steric Hindrance, Partial Double Bond, Thermal Activation).',
                      },
                      explanation: {
                        type: Type.STRING,
                        description: 'Concise mechanistic reason grounded in the actual reagents and temperature.',
                      },
                    },
                    required: ['factor', 'explanation'],
                  },
                  description: '2 to 3 crisp first-principles reasons.',
                },
                missingCondition: {
                  type: Type.STRING,
                  description: 'Single sentence naming the missing chemical or thermal condition.',
                },
                fixItHint: {
                  type: Type.STRING,
                  description: 'Actionable 1-line Fix It hint telling the student how to get a valid test.',
                },
              },
              required: ['headline', 'physicalChemistryReasons', 'missingCondition', 'fixItHint'],
            },
          },
        }),
      );

      const parsed = safeJsonParse(response.text, 'Empty diagnosis payload from Gemini.');
      res.json(parsed);
    } catch (err) {
      const parsed = parseErrorPayload(err);
      res.status(parsed.status).json({ code: parsed.code, message: parsed.message });
    }
  });

  // 2. Socratic Mechanism Quizzer (gemini-4-hydrogen + JSON schema)
  app.post('/api/tutor/quiz', async (req: Request, res: Response) => {
    try {
      const { labContext } = req.body ?? {};
      if (!isValidLabContext(labContext)) {
        res.status(400).json({ code: 'INVALID_REQUEST', message: 'Missing valid labContext.' });
        return;
      }

      const ai = getAiClient();
      const contextText = formatLabContextBlock(labContext);

      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: DEEP_MODEL,
          contents: [
            'Generate a 3-question progressive Socratic mechanism challenge for the reaction the student just executed.',
            '',
            'LIVE LAB SNAPSHOT:',
            contextText,
          ].join('\n'),
          config: {
            systemInstruction: [
              'You are a strict Class 12 NCERT & MP Board Chemistry Viva Examiner.',
              'Build exactly 3 progressive mechanism questions tied directly to the exact reaction performed in the test tube:',
              '1) id "q1", stageLabel "Q1 · Polarity & Roles": Identify the Nucleophile (delta-) and Electrophile (delta+) or active attacking/oxidizing species.',
              '2) id "q2", stageLabel "Q2 · Intermediate & Driving Force": Predict the key intermediate/transition state or explain why resonance/stability drives this exact product.',
              '3) id "q3", stageLabel "Q3 · NCERT / MP Board Viva Trap": A sharp board-exam exception, condition change, or distinguishing-test twist.',
              'Each question must include exactly 4 plausible, rigorous multiple-choice options (short enough to scan cleanly) without revealing which option is correct.',
            ].join(' '),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reactionTitle: {
                  type: Type.STRING,
                  description: 'Exact NCERT name of the performed reaction.',
                },
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: {
                        type: Type.STRING,
                        description: 'Must be q1, q2, or q3 in sequence.',
                      },
                      stageLabel: {
                        type: Type.STRING,
                        description: 'Short label for the question stage.',
                      },
                      prompt: {
                        type: Type.STRING,
                        description: 'Focused, rigorous Socratic question text.',
                      },
                      options: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING },
                        description: 'Exactly 4 concise multiple-choice options.',
                      },
                      conceptFocus: {
                        type: Type.STRING,
                        description: 'Short tag of the tested physical chemistry concept.',
                      },
                    },
                    required: ['id', 'stageLabel', 'prompt', 'options', 'conceptFocus'],
                  },
                },
              },
              required: ['reactionTitle', 'questions'],
            },
          },
        }),
      );

      const parsed = safeJsonParse(response.text, 'Empty quiz payload from Gemini.');
      res.json(parsed);
    } catch (err) {
      const parsed = parseErrorPayload(err);
      res.status(parsed.status).json({ code: parsed.code, message: parsed.message });
    }
  });

  // 3. Fast Strict Quiz Grader (gemini-3.1-flash-lite + JSON schema)
  app.post('/api/tutor/grade', async (req: Request, res: Response) => {
    try {
      const { labContext, question, selectedOption, writtenExplanation } = req.body ?? {};
      if (!isValidLabContext(labContext) || !question || typeof question.prompt !== 'string') {
        res.status(400).json({ code: 'INVALID_REQUEST', message: 'Missing labContext or question.' });
        return;
      }

      const answerSummary = [
        selectedOption ? `Selected option: ${String(selectedOption)}` : null,
        writtenExplanation && String(writtenExplanation).trim()
          ? `Written explanation: ${String(writtenExplanation).trim()}`
          : null,
      ]
        .filter(Boolean)
        .join('\n');

      if (!answerSummary) {
        res.status(400).json({
          code: 'EMPTY_ANSWER',
          message: 'Select an option or type a short explanation before grading.',
        });
        return;
      }

      const ai = getAiClient();
      const contextText = formatLabContextBlock(labContext);

      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: FAST_GRADER_MODEL,
          contents: [
            'LIVE LAB SNAPSHOT:',
            contextText,
            '',
            `QUESTION (${String(question.stageLabel ?? '')}): ${question.prompt}`,
            Array.isArray(question.options)
              ? `OPTIONS:\n${question.options.map((o: string, i: number) => `${i + 1}. ${o}`).join('\n')}`
              : '',
            '',
            'STUDENT SUBMISSION:',
            answerSummary,
          ].join('\n'),
          config: {
            systemInstruction: [
              'You are a strict, analytical NCERT Class 12 Chemistry Mentor grading a student answer.',
              'Zero sugarcoating, zero generic praise ("Great job!", "Nice try!").',
              'Evaluate electron-flow accuracy, nucleophile/electrophile polarity, resonance stabilization, and NCERT syllabus exceptions.',
              'Return verdict "CORRECT" only if the core mechanistic logic and selected option are chemically sound; otherwise return "LOGIC_FLAW".',
              'If LOGIC_FLAW, pinpoint the exact flaw in electron flow, bond polarity, or reaction condition in 1-2 crisp sentences.',
              'Always provide the exact underlying chemical principle in correctPrinciple (1-2 crisp sentences).',
            ].join(' '),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                verdict: {
                  type: Type.STRING,
                  description: 'Strictly either CORRECT or LOGIC_FLAW.',
                },
                scoreLabel: {
                  type: Type.STRING,
                  description: '2-4 word diagnostic label, e.g. "Sound Electron Flow" or "Polarity Reversal".',
                },
                electronFlowCritique: {
                  type: Type.STRING,
                  description: 'Direct, analytical critique of the student reasoning with zero fluff.',
                },
                correctPrinciple: {
                  type: Type.STRING,
                  description: 'Exact first-principles mechanism truth for NCERT/MP Board.',
                },
              },
              required: ['verdict', 'scoreLabel', 'electronFlowCritique', 'correctPrinciple'],
            },
          },
        }),
      );

      const parsed = safeJsonParse<{
        verdict: string;
        scoreLabel: string;
        electronFlowCritique: string;
        correctPrinciple: string;
      }>(response.text, 'Empty grading payload from Gemini.');

      res.json({
        ...parsed,
        verdict: parsed.verdict === 'CORRECT' ? 'CORRECT' : 'LOGIC_FLAW',
      });
    } catch (err) {
      const parsed = parseErrorPayload(err);
      res.status(parsed.status).json({ code: parsed.code, message: parsed.message });
    }
  });

  // 4. Contextual Follow-Up Chat (gemini-4-hydrogen)
  app.post('/api/tutor/chat', async (req: Request, res: Response) => {
    try {
      const { labContext, message, history } = req.body ?? {};
      if (!isValidLabContext(labContext) || typeof message !== 'string' || !message.trim()) {
        res.status(400).json({ code: 'INVALID_REQUEST', message: 'Missing labContext or message.' });
        return;
      }

      const ai = getAiClient();
      const contextText = formatLabContextBlock(labContext);
      const priorTurns = Array.isArray(history)
        ? history
            .slice(-6)
            .map(
              (m: { role?: string; text?: string }) =>
                `${m.role === 'user' ? 'Student' : 'Mentor'}: ${String(m.text ?? '')}`,
            )
            .join('\n')
        : '';

      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: DEEP_MODEL,
          contents: [
            'LIVE LAB SNAPSHOT:',
            contextText,
            priorTurns ? `\nRECENT DISCUSSION:\n${priorTurns}` : '',
            `\nSTUDENT FOLLOW-UP QUESTION:\n${message.trim()}`,
          ].join('\n'),
          config: {
            systemInstruction: [
              'You are a strict, sharp, first-principles Class 12 NCERT & MP Board Chemistry Lab Mentor.',
              'Answer the student follow-up directly in 2 to 5 concise sentences using plain text and standard chemical formulas (no bloated markdown headers or filler).',
              'Anchor your explanation in electron movement (delta-/delta+), bond polarity, resonance, thermodynamics, or NCERT viva exceptions relevant to the live lab snapshot.',
            ].join(' '),
          },
        }),
      );

      const reply = (response.text ?? '').trim();
      if (!reply) {
        throw new Error('Gemini returned an empty response.');
      }

      res.json({ reply });
    } catch (err) {
      const parsed = parseErrorPayload(err);
      res.status(parsed.status).json({ code: parsed.code, message: parsed.message });
    }
  });

  // 5. Unknown Salt Practical Exam Grader (gemini-4-hydrogen + JSON schema)
  app.post('/api/tutor/salt-exam-grade', async (req: Request, res: Response) => {
    try {
      const {
        hiddenSaltName,
        hiddenFormula,
        hiddenCation,
        hiddenAnion,
        hiddenCationGroup,
        submittedCation,
        submittedAnion,
        studentNotes,
        observationLog,
      } = req.body ?? {};

      if (
        typeof hiddenCation !== 'string' ||
        typeof hiddenAnion !== 'string' ||
        typeof submittedCation !== 'string' ||
        typeof submittedAnion !== 'string'
      ) {
        res.status(400).json({
          code: 'INVALID_REQUEST',
          message: 'Missing hidden salt ground truth or student cation/anion submission.',
        });
        return;
      }

      const ai = getAiClient();
      const logLines = Array.isArray(observationLog) && observationLog.length > 0
        ? observationLog
            .map(
              (entry: { experiment?: string; observation?: string; inference?: string }, i: number) =>
                `${i + 1}. Experiment: ${String(entry.experiment ?? '')} | Observation: ${String(entry.observation ?? '')} | Inference: ${String(entry.inference ?? '')}`,
            )
            .join('\n')
        : 'No experiments were logged before submission (student guessed without running tests).';

      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: DEEP_MODEL,
          contents: [
            'GRADE THIS CLASS 12 NCERT / MP BOARD UNKNOWN SALT PRACTICAL EXAM:',
            '',
            `TRUE ASSIGNED SALT: ${String(hiddenSaltName ?? '')} (${String(hiddenFormula ?? '')})`,
            `TRUE CATION: ${hiddenCation} (${String(hiddenCationGroup ?? '')})`,
            `TRUE ANION: ${hiddenAnion}`,
            '',
            `STUDENT SUBMITTED CATION: ${submittedCation}`,
            `STUDENT SUBMITTED ANION: ${submittedAnion}`,
            studentNotes && String(studentNotes).trim()
              ? `STUDENT WRITTEN JUSTIFICATION: ${String(studentNotes).trim()}`
              : 'STUDENT WRITTEN JUSTIFICATION: None provided.',
            '',
            'STUDENT LAB OBSERVATION LOG (Chronological):',
            logLines,
          ].join('\n'),
          config: {
            systemInstruction: [
              'You are a strict Class 12 NCERT / MP Board Chemistry External Practical Examiner grading an Unknown Salt Analysis exam.',
              'Evaluate BOTH: (1) whether the submitted Cation and Anion match the true assigned salt, AND (2) procedural rigor in the Lab Observation Log.',
              'Check explicitly if the student skipped mandatory NCERT group reagents or confirmatory tests (e.g., skipping NH4Cl before NH4OH in Group III/V, skipping dil. HCl before H2S in Group II, skipping Lime Water for CO3^2-, skipping conc. HCl insolubility check for BaSO4, skipping NH4OH dissolution for AgCl, or guessing without running anion/cation tests).',
              'Score out of 10: up to 4 points for correct Cation + confirmation, up to 4 points for correct Anion + confirmation, up to 2 points for clean systematic group order without skipping mandatory reagents.',
              'Set overallVerdict to "PASS" if both cation and anion are correct and score >= 7, "PARTIAL" if one ion is right or both right with major procedural omissions, else "FAIL".',
              'Be concise, rigorous, and first-principles grounded (cite Q_ip vs K_sp, Common Ion Effect, or Flame Test ΔE = hc/λ where relevant).',
            ].join(' '),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                cationCorrect: { type: Type.BOOLEAN },
                anionCorrect: { type: Type.BOOLEAN },
                overallVerdict: {
                  type: Type.STRING,
                  description: 'Must be PASS, PARTIAL, or FAIL.',
                },
                scoreOutOf10: {
                  type: Type.NUMBER,
                  description: 'Integer or half-point score from 0 to 10.',
                },
                skippedMandatoryReagents: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'List of skipped mandatory reagents or confirmatory checks (empty array if protocol was complete).',
                },
                proceduralAudit: {
                  type: Type.STRING,
                  description: '2-3 crisp sentences auditing the student experiment log and group reagent order.',
                },
                conceptualFeedback: {
                  type: Type.STRING,
                  description: '2-3 crisp sentences of NCERT / MP Board physical chemistry feedback on the true salt.',
                },
              },
              required: [
                'cationCorrect',
                'anionCorrect',
                'overallVerdict',
                'scoreOutOf10',
                'skippedMandatoryReagents',
                'proceduralAudit',
                'conceptualFeedback',
              ],
            },
          },
        }),
      );

      const parsed = safeJsonParse<{
        cationCorrect: boolean;
        anionCorrect: boolean;
        overallVerdict: string;
        scoreOutOf10: number;
        skippedMandatoryReagents: string[];
        proceduralAudit: string;
        conceptualFeedback: string;
      }>(response.text, 'Empty salt exam grading payload from Gemini.');

      const normalizedVerdict =
        parsed.overallVerdict === 'PASS' || parsed.overallVerdict === 'PARTIAL'
          ? parsed.overallVerdict
          : 'FAIL';

      res.json({
        ...parsed,
        cationCorrect: submittedCation === hiddenCation,
        anionCorrect: submittedAnion === hiddenAnion,
        overallVerdict: normalizedVerdict,
        scoreOutOf10: Math.max(0, Math.min(10, Number(parsed.scoreOutOf10) || 0)),
        skippedMandatoryReagents: Array.isArray(parsed.skippedMandatoryReagents)
          ? parsed.skippedMandatoryReagents
          : [],
      });
    } catch (err) {
      const parsed = parseErrorPayload(err);
      res.status(parsed.status).json({ code: parsed.code, message: parsed.message });
    }
  });

  // 6. Volumetric Redox Titration Calculation Grader & Viva Examiner (gemini-4-hydrogen + JSON schema)
  app.post('/api/tutor/titration-grade', async (req: Request, res: Response) => {
    try {
      const {
        practicalId,
        trueEquivalenceMl,
        pipetteVolumeMl,
        analyteMolarity,
        trials,
        submittedConcordantMl,
        submittedMolarity,
        submittedStrengthGL,
        errorFlags,
      } = req.body ?? {};

      if (
        (practicalId !== 'mohrs_salt' && practicalId !== 'oxalic_acid') ||
        !Number.isFinite(Number(trueEquivalenceMl)) ||
        Number(trueEquivalenceMl) <= 0 ||
        !Number.isFinite(Number(submittedConcordantMl)) ||
        !Number.isFinite(Number(submittedMolarity)) ||
        !Number.isFinite(Number(submittedStrengthGL))
      ) {
        res.status(400).json({
          code: 'INVALID_REQUEST',
          message: 'Enter valid numeric values for Concordant Volume, Molarity (M), and Strength (g/L).',
        });
        return;
      }

      const eqMl = Number(trueEquivalenceMl);
      const v2Ml = Number.isFinite(Number(pipetteVolumeMl)) && Number(pipetteVolumeMl) > 0 ? Number(pipetteVolumeMl) : 20.0;
      const m2 = Number.isFinite(Number(analyteMolarity)) && Number(analyteMolarity) > 0 ? Number(analyteMolarity) : 0.05;
      const subConcordant = Number(submittedConcordantMl);
      const subMolarity = Number(submittedMolarity);
      const subStrength = Number(submittedStrengthGL);

      const n1 = 2;
      const n2 = practicalId === 'mohrs_salt' ? 10 : 5;
      const trueMolarity = Number((((n1 / n2) * (m2 * v2Ml)) / eqMl).toFixed(5));
      const trueStrengthGL = Number((trueMolarity * 158.0).toFixed(3));

      // Tolerances matching NCERT Class 12 board practical grading
      const concordantCorrect = Math.abs(subConcordant - eqMl) <= 0.25;
      // Also verify molarity relative to student's concordant volume or true equivalence
      const molarityTolerance = Math.max(0.0012, trueMolarity * 0.035);
      const strengthTolerance = Math.max(0.2, trueStrengthGL * 0.035);
      const molarityCorrect = Math.abs(subMolarity - trueMolarity) <= molarityTolerance;
      const strengthCorrect = Math.abs(subStrength - trueStrengthGL) <= strengthTolerance;

      const trialRows = Array.isArray(trials) && trials.length > 0
        ? trials
            .map(
              (
                t: {
                  trialNumber?: number;
                  initialReadingMl?: number;
                  finalReadingMl?: number;
                  volumeUsedMl?: number;
                  status?: string;
                },
                idx: number,
              ) =>
                `Trial ${t.trialNumber ?? idx + 1}: Initial ${Number(t.initialReadingMl ?? 0).toFixed(2)} mL -> Final ${Number(t.finalReadingMl ?? 0).toFixed(2)} mL | Volume Used = ${Number(t.volumeUsedMl ?? 0).toFixed(2)} mL | Status: ${String(t.status ?? 'endpoint')}`,
            )
            .join('\n')
        : 'No titration trials logged in the table.';

      const flagsList = Array.isArray(errorFlags) && errorFlags.length > 0
        ? errorFlags.map((f: unknown) => String(f)).join('; ')
        : 'None (clean bench technique)';

      const practicalLabel =
        practicalId === 'mohrs_salt'
          ? "KMnO4 vs. Standard Mohr's Salt (M/20, Ratio 1:5, Room Temp)"
          : 'KMnO4 vs. Standard Oxalic Acid (M/20, Ratio 2:5, Heated 60-70°C)';

      const ai = getAiClient();

      const response = await withTransientRetry(() =>
        ai.models.generateContent({
          model: DEEP_MODEL,
          contents: [
            'GRADE THIS CLASS 12 NCERT / MP BOARD VOLUMETRIC REDOX TITRATION PRACTICAL:',
            '',
            `PRACTICAL: ${practicalLabel}`,
            `TRUE EQUIVALENCE TITRE: ${eqMl.toFixed(2)} mL (20.0 mL of M/20 analyte)`,
            `TRUE KMnO4 MOLARITY (M1): ${trueMolarity.toFixed(4)} M`,
            `TRUE KMnO4 STRENGTH: ${trueStrengthGL.toFixed(2)} g/L (M1 × 158 g/mol)`,
            '',
            'STUDENT LOGGED TRIALS:',
            trialRows,
            '',
            'STUDENT SUBMITTED CALCULATIONS:',
            `Concordant Volume (V1): ${subConcordant.toFixed(2)} mL [${concordantCorrect ? 'WITHIN ±0.25 mL' : 'OUT OF RANGE'}]`,
            `Calculated Molarity (M1): ${subMolarity} M [${molarityCorrect ? 'CORRECT' : 'INCORRECT'}]`,
            `Calculated Strength: ${subStrength} g/L [${strengthCorrect ? 'CORRECT' : 'INCORRECT'}]`,
            `LAB PROCEDURAL FLAGS RECORDED: ${flagsList}`,
          ].join('\n'),
          config: {
            systemInstruction: [
              'You are a strict, analytical Class 12 NCERT & MP Board Chemistry External Practical Examiner grading a Volumetric Redox Titration (KMnO4).',
              'Zero sugarcoating. Audit two areas rigorously:',
              '1. calculationAudit (2-3 crisp sentences): Check stoichiometric formula M1V1/n1 = M2V2/n2 (n1=2, n2=10 for Mohr salt; n1=2, n2=5 for Oxalic acid), Molarity precision, and Strength = Molarity × 158 g/mol.',
              '2. proceduralAudit (2-3 crisp sentences): Audit concordant readings (two trials within ±0.10 mL), overshoots, and any recorded procedural errors (missing dil. H2SO4 -> brown MnO2, HCl -> Cl2 gas, HNO3 competing oxidizer, cold Oxalic Acid, or heated Mohr salt).',
              '3. Generate EXACTLY 2 strict, high-yield MP Board / NCERT vivaQuestions tailored to this exact practical (e.g., upper meniscus rule for dark KMnO4, Mn2+ autocatalysis in Oxalic Acid, why dil. H2SO4 instead of HCl/HNO3, why KMnO4 acts as a self-indicator, or why Mohr salt is not heated).',
              'Score out of 10: 4 pts concordant titre accuracy, 3 pts Molarity & Strength calculations, 3 pts clean technique (deduct for overshoots or acid/temp mistakes).',
              'overallVerdict: "PASS" if score >= 7 and molarityCorrect && strengthCorrect, "PARTIAL" if score >= 4, else "FAIL".',
            ].join(' '),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                overallVerdict: {
                  type: Type.STRING,
                  description: 'Must be PASS, PARTIAL, or FAIL.',
                },
                scoreOutOf10: {
                  type: Type.NUMBER,
                  description: 'Score from 0 to 10.',
                },
                calculationAudit: {
                  type: Type.STRING,
                  description: '2-3 sharp sentences auditing M1V1/n1 = M2V2/n2 and Strength = M1 × 158 g/L.',
                },
                proceduralAudit: {
                  type: Type.STRING,
                  description: '2-3 sharp sentences auditing concordant trials, overshoots, and acid/temperature mistakes.',
                },
                vivaQuestions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      question: { type: Type.STRING },
                      expectedConcept: { type: Type.STRING },
                      vivaTip: { type: Type.STRING },
                    },
                    required: ['id', 'question', 'expectedConcept', 'vivaTip'],
                  },
                  description: 'Exactly 2 strict MP Board / NCERT titration viva questions.',
                },
              },
              required: [
                'overallVerdict',
                'scoreOutOf10',
                'calculationAudit',
                'proceduralAudit',
                'vivaQuestions',
              ],
            },
          },
        }),
      );

      const parsed = safeJsonParse<{
        overallVerdict: string;
        scoreOutOf10: number;
        calculationAudit: string;
        proceduralAudit: string;
        vivaQuestions: Array<{
          id: string;
          question: string;
          expectedConcept: string;
          vivaTip: string;
        }>;
      }>(response.text, 'Empty titration grading payload from Gemini.');

      const normalizedVerdict =
        parsed.overallVerdict === 'PASS' || parsed.overallVerdict === 'PARTIAL'
          ? parsed.overallVerdict
          : 'FAIL';

      res.json({
        molarityCorrect,
        strengthCorrect,
        concordantCorrect,
        trueMolarity,
        trueStrengthGL,
        trueEquivalenceMl: eqMl,
        overallVerdict: normalizedVerdict,
        scoreOutOf10: Math.max(0, Math.min(10, Number(parsed.scoreOutOf10) || 0)),
        calculationAudit: parsed.calculationAudit,
        proceduralAudit: parsed.proceduralAudit,
        vivaQuestions: Array.isArray(parsed.vivaQuestions) ? parsed.vivaQuestions.slice(0, 2) : [],
      });
    } catch (err) {
      const parsed = parseErrorPayload(err);
      res.status(parsed.status).json({ code: parsed.code, message: parsed.message });
    }
  });

  // 7. 3D Molecular X-Ray "Why This Angle?" First-Principles Explainer (gemini-4-hydrogen + JSON schema)
  app.post('/api/tutor/molecular-angle', async (req: Request, res: Response) => {
    try {
      const {
        mechanismId,
        progress,
        substrateId,
        frontsideTest,
        stageTitle,
        centralHybridization,
        centralAngleDeg,
        geometryName,
        stericWarning,
        selectedAtom,
      } = req.body ?? {};

      if (
        mechanismId !== 'sn2' &&
        mechanismId !== 'sn1' &&
        mechanismId !== 'phenol_resonance'
      ) {
        res.status(400).json({ code: 'INVALID_REQUEST', message: 'Invalid molecular mechanismId.' });
        return;
      }

      const ai = getAiClient();
      const pct = Math.max(0, Math.min(100, Math.round(Number(progress) || 0)));
      const atomLine =
        selectedAtom && typeof selectedAtom === 'object'
          ? `Student Clicked Atom: ${String(selectedAtom.label ?? selectedAtom.id)} (${String(selectedAtom.element ?? '')}, hybridization ${String(selectedAtom.hybridization ?? '')}, angle ${String(selectedAtom.bondAngleDeg ?? '')}°, charge ${String(selectedAtom.partialCharge ?? '')})`
          : 'Student Clicked Atom: None (focus on the central reactive geometry)';

      const buildAngleRequest = (modelName: string) =>
        ai.models.generateContent({
          model: modelName,
          contents: [
            'EXPLAIN THIS PAUSED 3D MOLECULAR GEOMETRY & MECHANISM FRAME:',
            '',
            `Mechanism: ${mechanismId}`,
            `Reaction Coordinate Progress: ${pct}%`,
            `Stage: ${String(stageTitle ?? '')}`,
            `Substrate: ${String(substrateId ?? 'methyl')}`,
            `Attack Mode: ${frontsideTest ? 'FRONTSIDE ATTACK TEST (Clash Active)' : 'Standard Path'}`,
            `Central Geometry: ${String(geometryName ?? '')} | Hybridization: ${String(centralHybridization ?? '')} | Live Bond Angle: ${Number(centralAngleDeg || 109.5).toFixed(1)}°`,
            stericWarning ? `Steric/Electrostatic Warning: ${String(stericWarning)}` : '',
            atomLine,
          ]
            .filter(Boolean)
            .join('\n'),
          config: {
            systemInstruction: [
              'You are a razor-sharp Class 12 NCERT & Physical Organic Chemistry Professor inside a 3D Molecular X-Ray viewer.',
              'Explain the exact paused 3D geometry and bond angle from orbital & electrostatic first principles.',
              'explanation MUST be strictly 2 crisp, dense sentences (zero fluff, zero greeting).',
              'Cite the exact orbital physics for the current frame: for SN2 cite backside 180° overlap into the C-Br σ* antibonding orbital, trigonal bipyramidal sp2/p-orbital TS flattening (120°), Walden inversion, or Van der Waals steric hindrance on 3° tert-butyl / frontside δ--δ- electrostatic repulsion; for SN1 cite slow unimolecular C-Br heterolysis, planar sp2 (120°) 3° carbocation stabilized by 9 α-C-H hyperconjugation bonds, and equal 50/50 attack on both lobes of the empty perpendicular 2p orbital causing racemization; for Phenol cite +R lone-pair donation from oxygen into the aromatic π-system generating δ- density strictly at ortho (2,6) and para (4) carbons while meta (3,5) stays on a node, driving 2,4,6-Tribromophenol formation.',
            ].join(' '),
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: {
                  type: Type.STRING,
                  description: 'Crisp 4-8 word orbital physics title for this paused frame.',
                },
                explanation: {
                  type: Type.STRING,
                  description: 'Strictly 2 concise, rigorous sentences explaining WHY this exact angle/geometry occurs.',
                },
                orbitalPrinciple: {
                  type: Type.STRING,
                  description: 'Short 3-6 word principle tag (e.g., "180° σ* Backside Overlap" or "Empty 2p Orbital · Racemization").',
                },
              },
              required: ['headline', 'explanation', 'orbitalPrinciple'],
            },
          },
        });

      let response;
      try {
        response = await withTransientRetry(() => buildAngleRequest(DEEP_MODEL), 2);
      } catch (primaryErr) {
        const parsedPrimary = parseErrorPayload(primaryErr);
        if (parsedPrimary.status === 503 || parsedPrimary.code === 'MODEL_OVERLOADED') {
          response = await withTransientRetry(() => buildAngleRequest(FAST_GRADER_MODEL), 2);
        } else {
          throw primaryErr;
        }
      }

      const parsed = safeJsonParse(response.text, 'Empty molecular explanation payload from Gemini.');
      res.json(parsed);
    } catch (err) {
      const parsed = parseErrorPayload(err);
      res.status(parsed.status).json({ code: parsed.code, message: parsed.message });
    }
  });

  // Mount Vite middleware in development, or serve static production build
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`ChemBench 3D server running on http://0.0.0.0:${port}`);
  });
}

createApp().catch((err) => {
  console.error('Failed to start ChemBench 3D server:', err);
  process.exit(1);
});
