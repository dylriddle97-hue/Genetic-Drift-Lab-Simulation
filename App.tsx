import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Dna, ArrowRight, RefreshCcw, Play, Square, BrainCircuit, ChevronLeft, FlaskConical, Ship, AlertTriangle, BookOpen, CloudLightning, MapPin, CheckCircle, Clipboard, Check, XCircle, Info, TrendingUp, Download } from 'lucide-react';
import { SimulationConfig, GenerationData, SimulationState, ScenarioType, LabReport, QuizQuestion, ALLELE_A, ALLELE_B } from './types';
import { simulateNextGeneration } from './utils/simulationLogic';
import { generateSimulationAnalysis } from './services/geminiService';
import { PopulationGrid } from './components/PopulationGrid';
import { SimulationChart } from './components/SimulationChart';

// --- Linear Steps Definition ---
enum LabStage {
  INTRO = 0,
  DRIFT_PREDICT = 1,
  DRIFT_SIM = 2,
  BOTTLENECK_PREDICT = 3,
  BOTTLENECK_SIM = 4,
  FOUNDER_PREDICT = 5,
  FOUNDER_SIM = 6,
  QUIZ = 7,
  REPORT = 8
}

// --- Quiz Data ---
const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    question: "What is Genetic Drift?",
    options: [
      "Survival of the fittest (Natural Selection)",
      "Random changes in gene frequency due to chance",
      "Mutations caused by radiation",
      "Migration of animals to new areas"
    ],
    correctIndex: 1
  },
  {
    id: 2,
    question: "Which population is MOST affected by genetic drift?",
    options: [
      "Very large populations",
      "Populations with no predators",
      "Very small populations",
      "Populations with high genetic diversity"
    ],
    correctIndex: 2
  },
  {
    id: 3,
    question: "In the Bottleneck Effect, why does genetic diversity decrease?",
    options: [
      "Because the survivors are chosen randomly, losing some genes forever",
      "Because the disaster causes mutations",
      "Because the population gets too large",
      "Because new predators eat the genes"
    ],
    correctIndex: 0
  },
  {
    id: 4,
    question: "The Founder Effect happens when:",
    options: [
      "A population goes extinct",
      "A small group separates to start a new colony",
      "Two large populations mix together",
      "Aliens introduce new DNA"
    ],
    correctIndex: 1
  }
];

// --- Scenario Definitions ---
const SCENARIO_INFO = {
  DRIFT: {
    title: "What is Genetic Drift?",
    definition: "Genetic drift describes random fluctuations in the numbers of gene variants in a population.",
    details: "It happens in all populations but its effects are strongest in small populations. Unlike natural selection, it's not about survival of the fittest—it's just luck."
  },
  BOTTLENECK: {
    title: "The Bottleneck Effect",
    definition: "A sharp reduction in the size of a population due to environmental events (like earthquakes, floods, fires, or disease).",
    details: "The survivors are a random sample of the original group. Much genetic variation is lost forever because so few individuals make it through."
  },
  FOUNDER: {
    title: "The Founder Effect",
    definition: "Occurs when a small group of individuals separates from a larger population to establish a new colony.",
    details: "The new colony often has less genetic variation than the original population and different allele frequencies by chance."
  }
};

const App: React.FC = () => {
  // --- State ---
  const [stage, setStage] = useState<LabStage>(LabStage.INTRO);
  
  // Lab Report Data (Collecting student answers)
  const [report, setReport] = useState<LabReport>({
    driftHypothesis: "",
    driftResult: "",
    bottleneckHypothesis: "",
    bottleneckResult: "",
    founderHypothesis: "",
    founderResult: "",
    quizScore: 0,
    quizTotal: QUIZ_QUESTIONS.length
  });

  // Current Config (Derived from stage usually, but kept in state for simulation logic)
  const [config, setConfig] = useState<SimulationConfig>({
    scenario: 'DRIFT',
    populationSize: 20,
    initialFrequency: 0.5,
    maxGenerations: 50
  });

  // Simulation State
  const [currentPopSize, setCurrentPopSize] = useState(20);
  const [history, setHistory] = useState<GenerationData[]>([]);
  const [simState, setSimState] = useState<SimulationState>(SimulationState.IDLE);
  const [aiAnalysis, setAiAnalysis] = useState<string>("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  
  // Event Handling State
  const [showEventModal, setShowEventModal] = useState(false);
  const [eventAcknowledged, setEventAcknowledged] = useState(false);

  const timerRef = useRef<number | null>(null);

  // Quiz State
  const [quizAnswers, setQuizAnswers] = useState<number[]>(new Array(QUIZ_QUESTIONS.length).fill(-1));
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  // --- Configuration Helpers ---
  useEffect(() => {
    // Automatically set config when entering a SIM stage
    if (stage === LabStage.DRIFT_SIM || stage === LabStage.DRIFT_PREDICT) {
      setConfig({ scenario: 'DRIFT', populationSize: 100, initialFrequency: 0.5, maxGenerations: 50 });
    } else if (stage === LabStage.BOTTLENECK_SIM || stage === LabStage.BOTTLENECK_PREDICT) {
      setConfig({ scenario: 'BOTTLENECK', populationSize: 100, initialFrequency: 0.5, maxGenerations: 50, bottleneckGen: 10, bottleneckSize: 5 });
    } else if (stage === LabStage.FOUNDER_SIM || stage === LabStage.FOUNDER_PREDICT) {
      setConfig({ scenario: 'FOUNDER', populationSize: 10, initialFrequency: 0.5, maxGenerations: 50 });
    }
  }, [stage]);

  // --- Simulation Logic ---
  const resetSimulation = useCallback(() => {
    setHistory([{
      generation: 0,
      frequencyA: config.initialFrequency,
      frequencyB: 1 - config.initialFrequency,
      populationSize: config.populationSize
    }]);
    setCurrentPopSize(config.populationSize);
    setSimState(SimulationState.IDLE);
    setAiAnalysis("");
    setEventAcknowledged(false);
    setShowEventModal(false);
  }, [config]);

  // Trigger reset when config changes (which happens on stage change)
  useEffect(() => {
    resetSimulation();
  }, [config, resetSimulation]);

  // Monitor for Bottleneck Event Interruption
  useEffect(() => {
    if (config.scenario === 'BOTTLENECK' && config.bottleneckGen && simState === SimulationState.RUNNING) {
        const lastGen = history[history.length - 1];
        // Pause right when the population crashes
        if (lastGen.generation === config.bottleneckGen && !eventAcknowledged) {
            setSimState(SimulationState.IDLE);
            if (timerRef.current) window.clearInterval(timerRef.current);
            setShowEventModal(true);
        }
    }
  }, [history, config, simState, eventAcknowledged]);

  const runStep = useCallback(() => {
    setHistory(prev => {
      const last = prev[prev.length - 1];
      
      if (last.frequencyA === 1 || last.frequencyA === 0 || last.generation >= config.maxGenerations) {
        setSimState(SimulationState.FINISHED);
        if (timerRef.current) window.clearInterval(timerRef.current);
        return prev;
      }

      let nextPopSize = config.populationSize;
      
      // Bottleneck Logic with Gradual Recovery
      if (config.scenario === 'BOTTLENECK' && config.bottleneckGen) {
        const nextGen = last.generation + 1;
        const crashStart = config.bottleneckGen;
        const crashDuration = 3; // Stay small for 3 gens
        const recoveryDuration = 3; // Grow back for 3 gens
        const recoveryStart = crashStart + crashDuration;
        
        if (nextGen >= crashStart && nextGen < recoveryStart) {
          // CRASH PHASE: Stay at bottleneck size
          nextPopSize = config.bottleneckSize || 5;
        } else if (nextGen >= recoveryStart && nextGen < recoveryStart + recoveryDuration) {
          // RECOVERY PHASE: Stepwise Growth (Logistic-ish)
          // Example: 5 -> 25 -> 50 -> 80 -> 100
          const progress = nextGen - recoveryStart; // 0, 1, 2
          if (progress === 0) nextPopSize = 25;
          else if (progress === 1) nextPopSize = 50;
          else if (progress === 2) nextPopSize = 80;
        } else {
          // STABLE PHASE
          nextPopSize = config.populationSize;
        }
      }
      
      setCurrentPopSize(nextPopSize);
      const nextFreqA = simulateNextGeneration(last.frequencyA, nextPopSize);
      
      return [...prev, {
        generation: last.generation + 1,
        frequencyA: nextFreqA,
        frequencyB: 1 - nextFreqA,
        populationSize: nextPopSize
      }];
    });
  }, [config]);

  const togglePlay = () => {
    if (simState === SimulationState.RUNNING) {
      setSimState(SimulationState.IDLE);
      if (timerRef.current) window.clearInterval(timerRef.current);
    } else {
      const last = history[history.length - 1];
      if (last.frequencyA === 1 || last.frequencyA === 0 || last.generation >= config.maxGenerations) return;
      
      setSimState(SimulationState.RUNNING);
      timerRef.current = window.setInterval(runStep, 800);
    }
  };

  const resumeFromModal = () => {
      setShowEventModal(false);
      setEventAcknowledged(true);
      setSimState(SimulationState.RUNNING);
      timerRef.current = window.setInterval(runStep, 800);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  // --- Handlers ---

  const handleNextStage = () => {
    // Save results if leaving a simulation
    if (stage === LabStage.DRIFT_SIM) {
      const last = history[history.length - 1];
      const resultStr = last.frequencyA === 1 ? "Red Fixed" : last.frequencyA === 0 ? "Blue Fixed" : "Drifted/Mixed";
      setReport(prev => ({ ...prev, driftResult: `${resultStr} (Gen ${last.generation})` }));
    } else if (stage === LabStage.BOTTLENECK_SIM) {
      const last = history[history.length - 1];
      const resultStr = last.frequencyA === 1 ? "Red Fixed" : last.frequencyA === 0 ? "Blue Fixed" : "Drifted/Mixed";
      setReport(prev => ({ ...prev, bottleneckResult: `${resultStr} (Gen ${last.generation})` }));
    } else if (stage === LabStage.FOUNDER_SIM) {
      const last = history[history.length - 1];
      const resultStr = last.frequencyA === 1 ? "Red Fixed" : last.frequencyA === 0 ? "Blue Fixed" : "Drifted/Mixed";
      setReport(prev => ({ ...prev, founderResult: `${resultStr} (Gen ${last.generation})` }));
    }

    setStage(prev => prev + 1);
  };

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    let hypothesis = "";
    if (config.scenario === 'DRIFT') hypothesis = report.driftHypothesis;
    if (config.scenario === 'BOTTLENECK') hypothesis = report.bottleneckHypothesis;
    if (config.scenario === 'FOUNDER') hypothesis = report.founderHypothesis;

    const analysis = await generateSimulationAnalysis(config, history, hypothesis);
    setAiAnalysis(analysis);
    setIsAnalyzing(false);
  };

  const handleQuizSubmit = () => {
    let score = 0;
    QUIZ_QUESTIONS.forEach((q, idx) => {
      if (quizAnswers[idx] === q.correctIndex) score++;
    });
    setReport(prev => ({ ...prev, quizScore: score }));
    setQuizSubmitted(true);
  };

  const generateReportText = () => {
    return `
DRIFT LAB - STUDENT REPORT
============================================
Date: ${new Date().toLocaleDateString()}
Time: ${new Date().toLocaleTimeString()}

--------------------------------------------
EXPERIMENT 1: GENETIC DRIFT
--------------------------------------------
Hypothesis: 
${report.driftHypothesis}

Result: 
${report.driftResult}

--------------------------------------------
EXPERIMENT 2: BOTTLENECK EFFECT
--------------------------------------------
Hypothesis: 
${report.bottleneckHypothesis}

Result: 
${report.bottleneckResult}

--------------------------------------------
EXPERIMENT 3: FOUNDER EFFECT
--------------------------------------------
Hypothesis: 
${report.founderHypothesis}

Result: 
${report.founderResult}

--------------------------------------------
FINAL QUIZ SCORE
--------------------------------------------
${report.quizScore} out of ${report.quizTotal}

============================================
End of Report
    `.trim();
  };

  const copyReportToClipboard = () => {
    navigator.clipboard.writeText(generateReportText());
    alert("Report copied to clipboard! You can now paste it into your assignment.");
  };

  const downloadReport = () => {
    const text = generateReportText();
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `DriftLab_Report_${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // --- Renderers ---

  const renderProgressBar = () => {
    const getStatus = (targetStage: number) => {
      if (stage === targetStage) return "text-indigo-600 font-bold";
      if (stage > targetStage) return "text-slate-400";
      return "text-slate-300";
    };

    return (
       <div className="hidden md:flex items-center gap-2 text-xs uppercase tracking-wider">
          <span className={getStatus(LabStage.DRIFT_PREDICT)}>1. Drift</span>
          <span className="text-slate-300">/</span>
          <span className={getStatus(LabStage.BOTTLENECK_PREDICT)}>2. Bottleneck</span>
          <span className="text-slate-300">/</span>
          <span className={getStatus(LabStage.FOUNDER_PREDICT)}>3. Founder</span>
          <span className="text-slate-300">/</span>
          <span className={getStatus(LabStage.QUIZ)}>4. Quiz</span>
       </div>
    );
  };

  const renderIntro = () => (
    <div className="flex flex-col items-center justify-center max-w-3xl mx-auto text-center space-y-8 animate-fadeIn py-10">
      <div className="bg-indigo-100 p-6 rounded-full mb-4">
        <Dna className="w-20 h-20 text-indigo-600" />
      </div>
      <h1 className="text-5xl font-extrabold text-slate-900 tracking-tight">
        DriftLab
      </h1>
      <p className="text-xl text-slate-600 leading-relaxed max-w-2xl">
        Welcome to the Genetic Drift Laboratory.
        <br />
        In this lab, you will complete <strong>3 Experiments</strong> to understand how luck and random chance shape evolution.
      </p>
      <button 
        onClick={() => setStage(LabStage.DRIFT_PREDICT)}
        className="group flex items-center gap-2 px-8 py-4 bg-indigo-600 text-white rounded-full font-bold text-lg hover:bg-indigo-700 transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-1"
      >
        Start Experiment 1 <ArrowRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
      </button>
    </div>
  );

  const renderHypothesis = (scenario: ScenarioType, nextStage: LabStage, prompt: string, field: keyof LabReport) => (
    <div className="max-w-2xl mx-auto w-full animate-fadeIn h-full flex flex-col justify-center">
      <div className="bg-white p-8 rounded-2xl shadow-lg border border-slate-100">
        <div className="flex items-center gap-3 mb-4">
          <BookOpen className="w-8 h-8 text-indigo-600" />
          <h2 className="text-2xl font-bold text-slate-900">Make a Prediction</h2>
        </div>
        
        <div className="bg-indigo-50 p-4 rounded-lg border border-indigo-100 mb-6">
          <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">Experiment: {scenario}</span>
          <h4 className="font-bold text-indigo-900 text-lg mt-1">{prompt}</h4>
        </div>

        <label className="block text-slate-700 font-semibold mb-2">My Hypothesis:</label>
        <textarea 
          value={report[field] as string}
          onChange={(e) => setReport(prev => ({ ...prev, [field]: e.target.value }))}
          placeholder="I think that..."
          className="w-full p-4 rounded-xl border-2 border-slate-700 bg-slate-800 text-white placeholder-slate-400 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/30 transition-all outline-none min-h-[160px] text-lg shadow-inner mb-4"
        />
        
        <div className="text-right">
          <button 
            onClick={() => {
               if ((report[field] as string).trim().length < 5) {
                 alert("Please write a hypothesis before continuing!");
                 return;
               }
               setStage(nextStage);
            }}
            className="inline-flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-md"
          >
            Lock in Prediction <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  );

  const renderEventModal = () => {
    if (!showEventModal) return null;
    return (
      <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-fadeIn p-4">
        <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border-l-8 border-red-500 transform scale-100 transition-all">
          <div className="flex items-start gap-4">
             <div className="bg-red-100 p-3 rounded-full shrink-0">
               <AlertTriangle className="w-8 h-8 text-red-600" />
             </div>
             <div>
               <h3 className="text-2xl font-bold text-slate-900 mb-2">Disaster Struck!</h3>
               <p className="text-slate-600 mb-4">
                 A flash flood has wiped out most of the population. Only <strong>{config.bottleneckSize}</strong> individuals survived by chance.
               </p>
               <p className="text-slate-800 font-medium bg-red-50 p-3 rounded-lg border border-red-100 text-sm mb-6">
                 Notice how the population size (N) dropped instantly. The gene pool of the future now depends entirely on these few survivors.
               </p>
               <button 
                 onClick={resumeFromModal}
                 className="w-full py-3 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 shadow-lg transition-all flex items-center justify-center gap-2"
               >
                 <Play className="w-5 h-5 fill-current"/> Continue Simulation
               </button>
             </div>
          </div>
        </div>
      </div>
    );
  };

  const renderSimulation = () => {
    const currentGen = history[history.length - 1];
    const isFinished = currentGen.frequencyA === 1 || currentGen.frequencyA === 0 || currentGen.generation >= config.maxGenerations;
    const isFixed = currentGen.frequencyA === 1 || currentGen.frequencyA === 0;
    const fixedAlleleName = currentGen.frequencyA === 1 ? ALLELE_A.name : ALLELE_B.name;
    
    const getScenarioEvent = () => {
      if (config.scenario === 'BOTTLENECK' && config.bottleneckGen) {
          // Crash Phase (Gen 10, 11, 12)
          const isDisaster = currentGen.generation >= config.bottleneckGen && currentGen.generation < config.bottleneckGen + 3;
          // Recovery Phase (Gen 13, 14, 15)
          const isRecovering = currentGen.generation >= config.bottleneckGen + 3 && currentGen.generation < config.bottleneckGen + 6;
          
          if (isDisaster) return { icon: CloudLightning, title: "EVENT: FLASH FLOOD", desc: "Population crash!", color: "red", bg: "bg-red-50", border: "border-red-500", text: "text-red-900" };
          if (isRecovering) return { icon: TrendingUp, title: "RECOVERY", desc: "Population growing back.", color: "orange", bg: "bg-orange-50", border: "border-orange-500", text: "text-orange-900" };
      }
      if (config.scenario === 'FOUNDER' && currentGen.generation <= 2) {
           return { icon: MapPin, title: "EVENT: ARRIVAL", desc: "New colony established.", color: "amber", bg: "bg-amber-50", border: "border-amber-500", text: "text-amber-900" };
      }
      return null;
    };

    const activeEvent = getScenarioEvent();

    return (
      <div className="w-full h-[calc(100vh-7rem)] grid grid-cols-1 lg:grid-cols-12 gap-4 animate-fadeIn relative">
        {/* Modal Overlay if needed */}
        {renderEventModal()}

        <div className="lg:col-span-3 flex flex-col gap-4 overflow-y-auto custom-scrollbar pr-1">
          <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 shrink-0">
            <div className="mb-3">
              <span className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide border ${config.scenario === 'BOTTLENECK' ? 'bg-orange-100 text-orange-700 border-orange-200' : config.scenario === 'FOUNDER' ? 'bg-green-100 text-green-700 border-green-200' : 'bg-blue-100 text-blue-700 border-blue-200'}`}>
                {config.scenario} Mode
              </span>
            </div>

            <div className="flex gap-2 mb-4">
              {!isFinished ? (
                <button 
                  onClick={togglePlay}
                  className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl font-bold transition-all text-white shadow-sm text-sm transform active:scale-95 ${simState === SimulationState.RUNNING ? 'bg-amber-500 hover:bg-amber-600' : 'bg-emerald-500 hover:bg-emerald-600'}`}
                >
                  {simState === SimulationState.RUNNING ? <><Square className="w-4 h-4 fill-current" /> Pause</> : <><Play className="w-4 h-4 fill-current" /> Run</>}
                </button>
              ) : (
                 <button 
                  onClick={resetSimulation}
                  className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-xl font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 shadow-sm text-sm"
                >
                  <RefreshCcw className="w-4 h-4" /> Retry
                </button>
              )}
            </div>

            <div className="space-y-2 text-sm bg-slate-50 p-3 rounded-xl border border-slate-100">
              <div className="flex justify-between border-b border-slate-200 pb-1">
                <span className="text-slate-500">Generation</span>
                <span className="font-mono font-bold text-slate-800">{currentGen.generation}</span>
              </div>
              <div className="flex justify-between pt-1">
                <span className="text-slate-500">Population</span>
                <span className={`font-mono font-bold transition-colors duration-300 ${currentPopSize < 20 ? 'text-red-600' : 'text-slate-800'}`}>
                  {currentPopSize}
                </span>
              </div>
            </div>

             {isFinished && isFixed && (
                <div className="mt-4 p-3 bg-slate-800 text-white rounded-xl shadow-md border border-slate-700 flex flex-col gap-2 animate-fadeIn">
                    <div className="flex items-center gap-2 text-yellow-400 font-bold uppercase text-xs tracking-wide">
                        <Info className="w-4 h-4" />
                        <span>Result: Fixation</span>
                    </div>
                    <p className="text-sm leading-relaxed">
                        The <strong>{fixedAlleleName}</strong> gene took over completely!
                        <br/><br/>
                        <span className="text-slate-300 text-xs">
                        This is called <strong>Allele Fixation</strong>. The other gene variation is now lost forever unless re-introduced by mutation or migration.
                        </span>
                    </p>
                </div>
             )}

             {isFinished && !aiAnalysis && (
                <div className="mt-4 animate-pulse">
                   <button 
                    onClick={handleAnalyze}
                    disabled={isAnalyzing}
                    className="w-full flex items-center justify-center gap-2 bg-indigo-100 text-indigo-700 py-3 px-3 rounded-xl shadow-sm font-bold hover:bg-indigo-200 transition-all text-sm"
                   >
                     <BrainCircuit className="w-5 h-5" />
                     {isAnalyzing ? "Thinking..." : "Teacher Feedback"}
                   </button>
                </div>
             )}
          </div>

          {/* Educational Definition Card */}
          <div className="bg-indigo-50 p-4 rounded-2xl border border-indigo-100 text-indigo-900 shadow-sm shrink-0">
             <div className="flex items-center gap-2 mb-2 font-bold uppercase text-xs tracking-wider opacity-70">
               <BookOpen className="w-4 h-4" /> Key Concept
             </div>
             <h4 className="font-bold text-lg mb-1 leading-tight">{SCENARIO_INFO[config.scenario].title}</h4>
             <p className="text-sm leading-relaxed mb-3">{SCENARIO_INFO[config.scenario].definition}</p>
             <div className="text-xs bg-white/60 p-2 rounded border border-indigo-100/50 italic flex gap-2 items-start">
                <Info className="w-3 h-3 mt-0.5 shrink-0 text-indigo-500" />
                <span>"{SCENARIO_INFO[config.scenario].details}"</span>
             </div>
          </div>

          {aiAnalysis && (
            <div className="bg-white p-4 rounded-2xl border-2 border-indigo-100 shadow-sm animate-fadeIn shrink-0">
               <div className="flex items-center gap-2 mb-2 text-indigo-700 font-bold border-b border-indigo-100 pb-2 text-sm">
                 <BrainCircuit className="w-4 h-4" /> Feedback
               </div>
               <p className="text-indigo-900 text-xs leading-relaxed font-medium mb-3">
                 {aiAnalysis}
               </p>
               <button 
                 onClick={handleNextStage}
                 className="w-full py-2 bg-indigo-600 text-white rounded-lg font-bold text-sm hover:bg-indigo-700 flex items-center justify-center gap-2"
               >
                 Complete & Continue <ArrowRight className="w-4 h-4" />
               </button>
            </div>
          )}
          
          {/* Fallback Next Button if they skip analysis */}
          {isFinished && !aiAnalysis && (
              <button 
                 onClick={handleNextStage}
                 className="mt-2 w-full py-3 border-2 border-slate-200 text-slate-500 hover:border-indigo-500 hover:text-indigo-600 rounded-xl font-bold text-sm transition-all"
               >
                 Skip Feedback & Continue
               </button>
          )}
        </div>

        <div className="lg:col-span-9 flex flex-col gap-4 h-full overflow-hidden">
          {activeEvent && (
            <div className={`p-2 px-4 rounded-lg border-l-4 shadow-sm flex items-center gap-3 animate-pulse shrink-0 ${activeEvent.bg} ${activeEvent.border} ${activeEvent.text}`}>
                <activeEvent.icon className="w-5 h-5" />
                <div>
                    <h4 className="font-bold text-xs uppercase tracking-wide inline mr-2">{activeEvent.title}</h4>
                    <span className="text-xs font-medium">{activeEvent.desc}</span>
                </div>
            </div>
          )}
          <div className="h-[35%] min-h-[180px] shrink-0">
            <SimulationChart data={history} config={config} />
          </div>
          <div className="flex-1 min-h-0">
            <PopulationGrid 
              size={currentPopSize} 
              freqA={currentGen.frequencyA} 
              isAnimating={simState === SimulationState.RUNNING}
              scenario={config.scenario}
            />
          </div>
        </div>
      </div>
    );
  };

  const renderQuiz = () => (
    <div className="max-w-3xl mx-auto w-full animate-fadeIn pb-10">
       <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
          <div className="bg-indigo-600 p-8 text-white text-center">
            <CheckCircle className="w-12 h-12 mx-auto mb-4 opacity-90" />
            <h2 className="text-3xl font-bold mb-2">Final Quiz</h2>
            <p className="opacity-80">Let's see what you learned about genetic drift!</p>
          </div>
          
          <div className="p-8 space-y-8">
            {QUIZ_QUESTIONS.map((q, qIdx) => (
              <div key={q.id} className="border-b border-slate-100 pb-6 last:border-0">
                <h3 className="text-lg font-bold text-slate-800 mb-4">{qIdx + 1}. {q.question}</h3>
                <div className="grid grid-cols-1 gap-3">
                  {q.options.map((opt, optIdx) => (
                    <button
                      key={optIdx}
                      disabled={quizSubmitted}
                      onClick={() => {
                        const newAnswers = [...quizAnswers];
                        newAnswers[qIdx] = optIdx;
                        setQuizAnswers(newAnswers);
                      }}
                      className={`p-4 rounded-xl text-left font-medium transition-all flex justify-between items-center
                        ${quizSubmitted 
                           ? optIdx === q.correctIndex 
                              ? 'bg-green-100 text-green-800 border-2 border-green-400' 
                              : quizAnswers[qIdx] === optIdx 
                                 ? 'bg-red-50 text-red-800 border-2 border-red-200'
                                 : 'bg-slate-50 text-slate-400 opacity-50'
                           : quizAnswers[qIdx] === optIdx 
                              ? 'bg-indigo-100 text-indigo-900 border-2 border-indigo-500' 
                              : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-2 border-transparent'
                        }
                      `}
                    >
                      {opt}
                      {quizSubmitted && optIdx === q.correctIndex && <Check className="w-5 h-5 text-green-600"/>}
                      {quizSubmitted && quizAnswers[qIdx] === optIdx && optIdx !== q.correctIndex && <XCircle className="w-5 h-5 text-red-500"/>}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="p-8 bg-slate-50 border-t border-slate-200 flex justify-end">
            {!quizSubmitted ? (
               <button 
                onClick={handleQuizSubmit}
                disabled={quizAnswers.includes(-1)}
                className="px-8 py-3 bg-indigo-600 text-white font-bold rounded-xl shadow-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
               >
                 Submit Answers
               </button>
            ) : (
               <button 
                onClick={() => setStage(LabStage.REPORT)}
                className="px-8 py-3 bg-emerald-500 text-white font-bold rounded-xl shadow-md hover:bg-emerald-600 flex items-center gap-2"
               >
                 View Report Card <ArrowRight className="w-5 h-5" />
               </button>
            )}
          </div>
       </div>
    </div>
  );

  const renderReport = () => (
    <div className="max-w-2xl mx-auto w-full animate-fadeIn pb-10">
      <div className="bg-white rounded-2xl shadow-lg border border-slate-200 p-8">
         <div className="text-center mb-8">
           <div className="inline-block p-4 rounded-full bg-yellow-100 mb-4">
             <Clipboard className="w-10 h-10 text-yellow-600" />
           </div>
           <h2 className="text-3xl font-bold text-slate-900">Lab Completed!</h2>
           <p className="text-slate-500 mt-2">Excellent work. Now, turn in your lab report.</p>
         </div>

         <div className="grid grid-cols-2 gap-4 mb-8">
            <div className="col-span-2 bg-indigo-50 p-6 rounded-xl border border-indigo-100 flex items-center justify-between">
               <div>
                 <h4 className="text-indigo-900 font-bold uppercase tracking-wide text-xs">Quiz Score</h4>
                 <p className="text-4xl font-extrabold text-indigo-600">{report.quizScore} / {report.quizTotal}</p>
               </div>
               {report.quizScore === report.quizTotal ? <div className="text-3xl">🎉</div> : <div className="text-3xl">👍</div>}
            </div>
            
            {[
              { title: "Drift", res: report.driftResult }, 
              { title: "Bottleneck", res: report.bottleneckResult }, 
              { title: "Founder", res: report.founderResult }
            ].map((item, i) => (
              <div key={i} className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                 <h5 className="text-slate-500 font-bold text-xs uppercase">{item.title}</h5>
                 <p className="font-bold text-slate-800">{item.res || "N/A"}</p>
              </div>
            ))}
         </div>
         
         <div className="space-y-3 bg-slate-900 p-6 rounded-xl shadow-xl text-white">
            <h3 className="font-bold text-lg mb-2">Submission Center</h3>
            
            <button 
              onClick={downloadReport}
              className="w-full py-4 bg-white text-slate-900 font-bold rounded-lg hover:bg-slate-100 transition-all flex items-center justify-center gap-2 text-lg"
            >
              <Download className="w-6 h-6" /> Download Lab Report
            </button>

            <button 
              onClick={copyReportToClipboard}
              className="w-full py-3 bg-slate-800 text-slate-300 font-semibold rounded-lg hover:bg-slate-700 transition-all flex items-center justify-center gap-2 text-sm"
            >
              <Clipboard className="w-4 h-4" /> Copy Text to Clipboard
            </button>

            <div className="text-xs text-slate-400 text-center mt-4 pt-4 border-t border-slate-800">
               <p className="mb-1">Instructions: Click <strong>Download Lab Report</strong> to save your work as a text file.</p>
               <p>Then, upload this file to your class assignment (Google Classroom, Canvas, etc.).</p>
            </div>
         </div>
      </div>
    </div>
  );

  // --- Main Render ---

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-indigo-200 overflow-hidden flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm h-16 shrink-0">
        <div className="max-w-6xl mx-auto px-4 h-full flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white">
               <Dna className="w-5 h-5" />
            </div>
            <span className="font-bold text-xl tracking-tight text-slate-800">DriftLab</span>
          </div>
          {renderProgressBar()}
        </div>
      </header>

      <main className={`max-w-6xl mx-auto px-4 w-full flex-1 flex flex-col ${[LabStage.DRIFT_SIM, LabStage.BOTTLENECK_SIM, LabStage.FOUNDER_SIM].includes(stage) ? 'py-4 overflow-hidden' : 'py-8 overflow-y-auto'}`}>
        
        {stage === LabStage.INTRO && renderIntro()}

        {stage === LabStage.DRIFT_PREDICT && 
           renderHypothesis('DRIFT', LabStage.DRIFT_SIM, "In a small population, do you think the Red gene will stay at 50%, or is it likely to disappear or take over completely? Why?", 'driftHypothesis')
        }
        
        {stage === LabStage.DRIFT_SIM && renderSimulation()}

        {stage === LabStage.BOTTLENECK_PREDICT && 
           renderHypothesis('BOTTLENECK', LabStage.BOTTLENECK_SIM, "A disaster will kill most individuals at Generation 10. How will this change the genetic variety of the survivors compared to the original group?", 'bottleneckHypothesis')
        }
        
        {stage === LabStage.BOTTLENECK_SIM && renderSimulation()}

        {stage === LabStage.FOUNDER_PREDICT && 
           renderHypothesis('FOUNDER', LabStage.FOUNDER_SIM, "Since only a few individuals (N=10) are starting this new colony, do you think their genetics will look exactly like the large population they came from?", 'founderHypothesis')
        }
        
        {stage === LabStage.FOUNDER_SIM && renderSimulation()}

        {stage === LabStage.QUIZ && renderQuiz()}
        {stage === LabStage.REPORT && renderReport()}

      </main>
    </div>
  );
};

export default App;