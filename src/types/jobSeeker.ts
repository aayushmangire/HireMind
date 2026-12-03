export interface DiscoveredJob {
  id: string;
  title: string;
  department: string;
  location: string;
  work_mode: string;
  compensation: string;
  url: string;
  ats_provider: 'greenhouse' | 'lever' | 'ashby';
  posted_or_updated_at: string;
  snippet: string;
  content_text: string;
  relevance_score: number;
}

export interface SkillFrequency {
  skill: string;
  job_count: number;
  total_postings_analyzed: number;
  in_candidate_resume: boolean;
}

export interface SourceCitation {
  title: string;
  url: string;
  source_type: 'ats_board' | 'job_posting' | 'web_search' | 'company_site';
}

export interface CompanyDiscoveryResponse {
  company_name: string;
  ats_provider_detected: string | null;
  ats_slug_detected: string | null;
  board_url: string | null;
  total_open_roles: number;
  department_breakdown: Record<string, number>;
  recurring_skills: SkillFrequency[];
  jobs: DiscoveredJob[];
  note: string;
}

export interface PriorityAction {
  title: string;
  impact: 'high' | 'medium' | 'low';
  action: string;
  evidence_gap: string;
}

export interface AtsSubscores {
  jd_keyword_alignment: number;
  company_hiring_fit: number;
  impact_quantification: number;
  ats_parseability: number;
}

export interface AtsKeywordGap {
  overall_match_score: number;
  subscores: AtsSubscores;
  matched_must_haves: string[];
  missing_must_haves: string[];
  missing_company_trend_skills: string[];
  matched_nice_to_haves: string[];
  parseability_warnings: string[];
}

export interface CompanyHiringPulse {
  company_name: string;
  confidence: 'high' | 'partial' | 'jd_only';
  ats_provider_detected: string | null;
  board_url: string | null;
  total_open_roles: number;
  department_breakdown: Record<string, number>;
  related_open_roles: DiscoveredJob[];
  recurring_skills: SkillFrequency[];
  company_needs_summary: string[];
  hiring_focus_areas: string[];
  citations: SourceCitation[];
  data_limitations_note: string | null;
}

export interface BulletRewrite {
  section: string;
  original_bullet: string;
  rewritten_bullet: string;
  why_it_helps: string;
  needs_metric_input: boolean;
  metric_prompt: string | null;
}

export interface LinkedInAudit {
  headline_feedback: string;
  suggested_headlines: string[];
  about_feedback: string;
  consistency_alerts: string[];
  discoverability_keywords_to_add: string[];
}

export interface PrepQuestion {
  question: string;
  why_they_ask_this: string;
  suggested_story_angle: string;
}

export interface InterviewPrepPack {
  targeted_questions: PrepQuestion[];
  questions_to_ask_interviewer: string[];
}

export interface JobSeekerAnalysisResult {
  analysis_id: string;
  candidate_name: string;
  target_role: string;
  target_company: string;
  evaluated_at: string;
  engine_label: string;
  jd_source_mode: 'provided_jd' | 'company_openings_benchmark' | 'hybrid';
  has_linkedin_input: boolean;
  isOfflineFallback?: boolean;
  top_priorities: PriorityAction[];
  ats_match: AtsKeywordGap;
  company_hiring_pulse: CompanyHiringPulse;
  bullet_rewrites: BulletRewrite[];
  linkedin_audit: LinkedInAudit | null;
  interview_prep: InterviewPrepPack;
}
