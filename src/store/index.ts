import { configureStore } from "@reduxjs/toolkit";
import authReducer from "./slices/authSlice";
import workdayReducer from "./slices/workdaySlice";
import noticesReducer from "./slices/noticesSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    workday: workdayReducer,
    notices: noticesReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ["persist/PERSIST"],
      },
    }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
