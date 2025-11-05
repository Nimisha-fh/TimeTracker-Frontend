import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface NoticeInfo {
  id?: string; // Backend notice ID (after creation)
  type: 'camera' | 'comment';
  clickTime: number;
  activityName: string;
  createdAt?: string;
}

interface NoticesState {
  recentNotices: NoticeInfo[];
}

const initialState: NoticesState = {
  recentNotices: [],
};

const noticesSlice = createSlice({
  name: 'notices',
  initialState,
  reducers: {
    addNoticeInfo: (state, action: PayloadAction<NoticeInfo>) => {
      // Add to beginning of array (most recent first)
      state.recentNotices.unshift(action.payload);
      // Keep only last 50 notices
      if (state.recentNotices.length > 50) {
        state.recentNotices = state.recentNotices.slice(0, 50);
      }
    },
    clearNotices: (state) => {
      state.recentNotices = [];
    },
  },
});

export const { addNoticeInfo, clearNotices } = noticesSlice.actions;
export default noticesSlice.reducer;

