export interface DetectionResult {
  fire: boolean;
  smoke: boolean;
  flood: boolean;
  confidence: number;
  timestamp: string;
  description: string;
}

export interface AlertLog {
  id: string;
  type: 'fire' | 'smoke' | 'flood' | 'info';
  message: string;
  timestamp: string;
  status: 'sent' | 'failed' | 'pending';
}

export interface SystemStatus {
  isMonitoring: boolean;
  lastDetection: string | null;
  alertsEnabled: {
    email: boolean;
    sms: boolean;
  };
}
