export type JobStatus =
  | "queued"
  | "downloading"
  | "transcribing"
  | "analyzing"
  | "rendering"
  | "completed"
  | "failed"
  | "cancelled";

export type SourcePlatform = "youtube" | "tiktok" | "instagram" | "gdrive";

export type AspectRatio = "9:16" | "16:9" | "1:1" | "3:4" | "4:5";

export type FontStyle = "DEFAULT" | "STORYTELLER" | "HORMOZI" | "CINEMATIC";

export type FaceDetector = "mediapipe" | "yolo";

export type AIProvider = "gemini" | "nvidia" | "vllm";

export type WhisperDevice = "cuda" | "cpu" | "auto";

export interface ClipDetail {
  rank: number;
  viral_score?: number | null;
  title?: string | null;
  title_en?: string | null;
  filename: string;
  duration?: number | null;
  start_time?: number | null;
  end_time?: number | null;
  download_url: string;
  thumbnail_url?: string | null;
  metadata?: Record<string, unknown>;
}

export interface JobProgress {
  step: string;
  step_number: number;
  total_steps: number;
  message: string;
  percent: number;
  timestamp?: string;
}

export interface Job {
  id: string;
  status: JobStatus;
  created_at: string;
  updated_at: string;
  url?: string | null;
  upload_filename?: string | null;
  source: SourcePlatform;
  config: Record<string, unknown>;
  progress?: JobProgress | null;
  clips: ClipDetail[];
  error?: string | null;
  cancel_requested: boolean;
  log: string[];
}

export interface JobList {
  jobs: Job[];
  total: number;
}

export interface CreateJobPayload {
  source: SourcePlatform;
  clips: number;
  ratio: AspectRatio;
  font_style: FontStyle;
  whisper_model: string;
  whisper_device: WhisperDevice;
  ai_provider: AIProvider;
  url?: string;
  reuse_job_id?: string;
  vllm_model?: string;
  local_max_tokens?: number;
  whisper_compute_type?: string;
  use_broll?: boolean;
  use_hook_glitch?: boolean;
  use_auto_bgm?: boolean;
  use_karaoke_effect?: boolean;
  use_split_screen?: boolean;
  use_camera_switch?: boolean;
  no_subs?: boolean;
  hook_v2?: boolean;
  hook_v2_items?: number;
  no_segment_trim?: boolean;
  silence_trim?: boolean;
  use_dlp_subs?: boolean;
  load_gemini_json?: boolean;
}

export interface Settings {
  youtube_cookies_set: boolean;
  youtube_cookies_uploaded: boolean;
  google_api_key_set: boolean;
  pexels_api_key_set: boolean;
  hf_token_set: boolean;
  nvidia_api_key_set: boolean;
  vllm_api_key_set: boolean;
  vllm_model: string;
  local_max_tokens: number;
  default_clips: number;
  default_ratio: string;
  default_font_style: string;
  default_whisper_model: string;
  default_whisper_device: string;
  default_ai_provider: string;
  gpu_available: boolean;
}

export interface HealthInfo {
  status: string;
  version: string;
  gpu_available: boolean;
  ffmpeg_available: boolean;
  jobs_running: number;
  jobs_queued: number;
}

export interface UpdateSettingsPayload {
  google_api_key?: string;
  pexels_api_key?: string;
  hf_token?: string;
  nvidia_api_key?: string;
  default_clips?: number;
  default_ratio?: AspectRatio;
  default_font_style?: FontStyle;
  default_whisper_model?: string;
  default_whisper_device?: WhisperDevice;
  default_ai_provider?: AIProvider;
}

export type ConnectionStatus =
  | "unknown"
  | "checking"
  | "online"
  | "offline"
  | "not_ready";

export interface StreamEvent {
  type: string;
  status?: JobStatus;
  progress?: JobProgress | null;
  error?: string | null;
  cancel_requested?: boolean;
  clips?: ClipDetail[];
}
