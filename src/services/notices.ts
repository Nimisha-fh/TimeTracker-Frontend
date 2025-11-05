import type { AxiosInstance } from 'axios';

export interface CreateNoticeRequest {
  text?: string | null;
  mediaIds?: string[];
  visibilityScope: 'org' | 'team' | 'custom';
  targetIds?: string[];
  clientId?: string;
  workdayId?: string;
  workdayDate?: string; // YYYY-MM-DD format
  activityId?: string; // Associated activity ID
  activityType?: string; // Associated activity type
}

export interface GetNoticesParams {
  date?: string; // YYYY-MM-DD
  scope?: 'org' | 'team' | 'mine';
  limit?: number;
  cursor?: string;
}

export interface Media {
  id: string;
  url: string;
  thumbnailUrl?: string;
  mime?: string;
  sizeBytes?: number;
  width?: number;
  height?: number;
  createdAt?: string;
}

export interface Notice {
  id: string;
  orgId?: string;
  authorUserId?: string;
  text?: string | null;
  attachments?: Media[];
  visibilityScope: 'org' | 'team' | 'custom';
  targetIds?: string[];
  createdAt: string;
  activityId?: string; // Associated activity ID
  activityType?: string; // Associated activity type
  activityName?: string; // Activity display name (from backend)
}

class NoticesService {
  private axiosInstance: AxiosInstance;
  constructor(axiosInstance: AxiosInstance) {
    this.axiosInstance = axiosInstance;
  }

  async createNotice(payload: CreateNoticeRequest): Promise<Notice> {
    const response = await this.axiosInstance.post('/notices', payload);
    return response.data?.data || response.data;
  }

  async getNotices(params?: GetNoticesParams): Promise<{ items: Notice[]; nextCursor?: string }> {
    const response = await this.axiosInstance.get('/notices', { params });
    return response.data?.data || response.data;
  }
}

let noticesServiceInstance: NoticesService | null = null;

export const initializeNoticesService = (axiosInstance: AxiosInstance): void => {
  noticesServiceInstance = new NoticesService(axiosInstance);
};

export const getNoticesService = (): NoticesService => {
  if (!noticesServiceInstance) {
    throw new Error('NoticesService not initialized');
  }
  return noticesServiceInstance;
};

