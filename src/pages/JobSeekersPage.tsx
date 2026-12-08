import { useEffect, useState } from 'react';
import JobSeekerInputStudio from '../components/job-seekers/JobSeekerInputStudio';
import JobSeekerReportView from '../components/job-seekers/JobSeekerReportView';
import {
  discoverCompanyOpenings,
  runJobSeekerAnalysis,
  warmupBackendHealth,
} from '../services/jobSeekerService';
import {
  clearJobSeekerHistory,
  loadJobSeekerHistory,
  removeJobSeekerFromHistory,
  saveJobSeekerToHistory,
} from '../services/jobSeekerStorage';
import {
  CompanyDiscoveryResponse,
  DiscoveredJob,
  JobSeekerAnalysisResult,
} from '../types/jobSeeker';
import { extractCandidateNameFromResume } from '../utils/fileParser';
import { JobSeekerSamplePreset } from '../data/testSamples';
import { ArrowLeft, Compass, Sparkles } from 'lucide-react';

interface JobSeekersPageProps {
  onBackHome: () => void;
  onNavigateEvaluate: () => void;
}

export default function JobSeekersPage({
  onBackHome,
  onNavigateEvaluate,
}: JobSeekersPageProps) {
  const [viewMode, setViewMode] = useState<'studio' | 'report'>('studio');

  // Form inputs (preserved when toggling between studio & report)
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState('');
  const [linkedinFile, setLinkedinFile] = useState<File | null>(null);
  const [linkedinText, setLinkedinText] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [careersOrAtsUrl, setCareersOrAtsUrl] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [jobDescription, setJobDescription] = useState('');

  // Live company discovery state
  const [discoveryResult, setDiscoveryResult] = useState<CompanyDiscoveryResponse | null>(null);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [isDiscovering, setIsDiscovering] = useState(false);

  // Analysis progress & history state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStage, setAnalysisStage] = useState('');
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [history, setHistory] = useState<JobSeekerAnalysisResult[]>(() => loadJobSeekerHistory());
  const [activeReport, setActiveReport] = useState<JobSeekerAnalysisResult | null>(() => {
    const initial = loadJobSeekerHistory();
    return initial[0] || null;
  });

  useEffect(() => {
    warmupBackendHealth();
  }, []);

  const handleScanCompany = async () => {
    if (!companyName.trim()) return;
    setIsDiscovering(true);
    setDiscoveryError(null);
    try {
      const res = await discoverCompanyOpenings({
        companyName,
        careersOrAtsUrl,
        targetRole,
        resumeText,
      });
      setDiscoveryResult(res);
    } catch (err) {
      setDiscoveryResult(null);
      setDiscoveryError(
        err instanceof Error
          ? `${err.message}. You can still run full analysis to trigger Gemini Google Search discovery.`
          : 'Could not scan live ATS boards right now.'
      );
    } finally {
      setIsDiscovering(false);
    }
  };

  const handlePickDiscoveredJob = (job: DiscoveredJob) => {
    setTargetRole(job.title);
    if (job.content_text.trim()) {
      setJobDescription(job.content_text.trim());
    } else if (job.snippet.trim()) {
      setJobDescription(job.snippet.trim());
    }
    if (!careersOrAtsUrl.trim() && job.url) {
      setCareersOrAtsUrl(job.url);
    }
  };

  const handleRunAnalysis = async () => {
    setFormError(null);
    setIsAnalyzing(true);
    try {
      setAnalysisProgress(22);
      setAnalysisStage('Preparing resume & optional LinkedIn PDF inputs...');
      await new Promise((r) => setTimeout(r, 120));

      setAnalysisProgress(52);
      setAnalysisStage(
        companyName.trim()
          ? `Scanning ${companyName.trim()} public ATS boards & live hiring signals...`
          : 'Analyzing JD keywords & resume parseability...'
      );
      await new Promise((r) => setTimeout(r, 120));

      setAnalysisProgress(80);
      setAnalysisStage('Synthesizing skill gaps, truthful bullet rewrites & interview prep...');

      const candidateHint = extractCandidateNameFromResume(resumeText) || '';
      const result = await runJobSeekerAnalysis({
        resumeFile,
        resumeText,
        linkedinFile,
        linkedinText,
        linkedinUrl,
        companyName,
        careersOrAtsUrl,
        targetRole,
        jobDescription,
        candidateName: candidateHint,
      });

      setAnalysisProgress(100);
      setAnalysisStage('Analysis ready.');
      await new Promise((r) => setTimeout(r, 100));

      setActiveReport(result);
      setHistory(saveJobSeekerToHistory(result));
      setViewMode('report');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Job seeker analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleResetAll = () => {
    setResumeFile(null);
    setResumeText('');
    setLinkedinFile(null);
    setLinkedinText('');
    setLinkedinUrl('');
    setCompanyName('');
    setCareersOrAtsUrl('');
    setTargetRole('');
    setJobDescription('');
    setDiscoveryResult(null);
    setDiscoveryError(null);
    setFormError(null);
  };

  const handleLoadSamplePreset = (preset: JobSeekerSamplePreset) => {
    setResumeFile(null);
    setResumeText(preset.resumeText);
    setLinkedinFile(null);
    setLinkedinText(preset.linkedinText);
    setLinkedinUrl(preset.linkedinUrl);
    setCompanyName(preset.companyName);
    setCareersOrAtsUrl(preset.careersOrAtsUrl);
    setTargetRole(preset.targetRole);
    setJobDescription(preset.jobDescription);
    setDiscoveryResult(null);
    setDiscoveryError(null);
    setFormError(null);
  };

  return (
    <div className="max-w-6xl mx-auto px-5 py-8 space-y-6">
      {/* Top Studio Mode Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Overview</span>
          </button>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-primary text-primary-foreground text-[10px] font-bold uppercase tracking-wider">
              <Compass className="w-3 h-3" />
              Job Seekers Studio
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Tailor Your Resume to Live Company Needs
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-3xl">
            Benchmark your resume &amp; LinkedIn profile against target Job Descriptions, live public ATS openings, and real-time company hiring priorities—without fabricated claims.
          </p>
        </div>

        {activeReport && (
          <div className="inline-flex items-center p-1 rounded-lg bg-muted border border-border self-start">
            <button
              type="button"
              onClick={() => setViewMode('studio')}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-all ${
                viewMode === 'studio'
                  ? 'bg-secondary text-secondary-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Inputs Studio
            </button>
            <button
              type="button"
              onClick={() => setViewMode('report')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-all ${
                viewMode === 'report'
                  ? 'bg-secondary text-secondary-foreground shadow-2xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>Active Report</span>
            </button>
          </div>
        )}
      </div>

      {viewMode === 'report' && activeReport ? (
        <JobSeekerReportView
          result={activeReport}
          onBackToStudio={() => setViewMode('studio')}
          onRetryLive={
            resumeFile || resumeText.trim()
              ? () => {
                  setViewMode('studio');
                  void handleRunAnalysis();
                }
              : undefined
          }
          onPracticeRecruiterPanel={onNavigateEvaluate}
        />
      ) : (
        <JobSeekerInputStudio
          resumeFile={resumeFile}
          resumeText={resumeText}
          linkedinFile={linkedinFile}
          linkedinText={linkedinText}
          linkedinUrl={linkedinUrl}
          companyName={companyName}
          careersOrAtsUrl={careersOrAtsUrl}
          targetRole={targetRole}
          jobDescription={jobDescription}
          discoveryResult={discoveryResult}
          discoveryError={discoveryError}
          isDiscovering={isDiscovering}
          isAnalyzing={isAnalyzing}
          analysisStage={analysisStage}
          analysisProgress={analysisProgress}
          formError={formError}
          history={history}
          onResumeFileChange={(file, extracted) => {
            setResumeFile(file);
            setResumeText(extracted);
          }}
          onResumeTextChange={(text) => {
            if (resumeFile) setResumeFile(null);
            setResumeText(text);
          }}
          onLinkedinFileChange={(file, extracted) => {
            setLinkedinFile(file);
            setLinkedinText(extracted);
          }}
          onLinkedinTextChange={setLinkedinText}
          onLinkedinUrlChange={setLinkedinUrl}
          onCompanyNameChange={setCompanyName}
          onCareersUrlChange={setCareersOrAtsUrl}
          onTargetRoleChange={setTargetRole}
          onJobDescriptionChange={setJobDescription}
          onScanCompany={() => void handleScanCompany()}
          onPickDiscoveredJob={handlePickDiscoveredJob}
          onRunAnalysis={() => void handleRunAnalysis()}
          onLoadSamplePreset={handleLoadSamplePreset}
          onResetAll={handleResetAll}
          onOpenHistoryItem={(item) => {
            setActiveReport(item);
            setViewMode('report');
          }}
          onDeleteHistoryItem={(id) => {
            const next = removeJobSeekerFromHistory(id);
            setHistory(next);
            if (activeReport?.analysis_id === id) {
              setActiveReport(next[0] || null);
            }
          }}
          onClearHistory={() => {
            setHistory(clearJobSeekerHistory());
            setActiveReport(null);
          }}
        />
      )}
    </div>
  );
}
