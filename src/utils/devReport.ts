// 🔥 DEV-ONLY: Development diagnostics utility
// This file is only used in development builds

interface DevAction {
  screen: string;
  buttonId: string;
  handlerName: string;
  serviceMethod?: string;
  httpMethod?: string;
  urlPath?: string;
  payloadPreview?: any;
  timestamp: number;
}

class DevReport {
  private static instance: DevReport;
  private actions: DevAction[] = [];
  private lastUiAction: DevAction | null = null;

  static getInstance(): DevReport {
    if (!DevReport.instance) {
      DevReport.instance = new DevReport();
    }
    return DevReport.instance;
  }

  // Track UI action (button press)
  trackUiAction(screen: string, buttonId: string, handlerName: string): void {
    if (!__DEV__) return;

    const action: DevAction = {
      screen,
      buttonId,
      handlerName,
      timestamp: Date.now()
    };

    this.lastUiAction = action;
    this.actions.push(action);

    console.log(`🔍 [DEV] UI Action: ${screen} → ${buttonId} → ${handlerName}`);
  }

  // Track API call
  trackApiCall(serviceMethod: string, httpMethod: string, urlPath: string, payload?: any): void {
    if (!__DEV__) return;

    if (this.lastUiAction) {
      this.lastUiAction.serviceMethod = serviceMethod;
      this.lastUiAction.httpMethod = httpMethod;
      this.lastUiAction.urlPath = urlPath;
      this.lastUiAction.payloadPreview = payload ? JSON.stringify(payload).substring(0, 100) + '...' : undefined;

      console.log(`🔍 [DEV] API Call: ${this.lastUiAction.screen} → ${this.lastUiAction.buttonId} → ${serviceMethod} → ${httpMethod} ${urlPath}`);
    } else {
      console.log(`🔍 [DEV] API Call (no UI context): ${serviceMethod} → ${httpMethod} ${urlPath}`);
    }
  }

  // Get actions for current screen
  getScreenActions(screen: string): DevAction[] {
    return this.actions.filter(action => action.screen === screen);
  }

  // Get all actions
  getAllActions(): DevAction[] {
    return [...this.actions];
  }

  // Clear actions
  clearActions(): void {
    this.actions = [];
    this.lastUiAction = null;
  }

  // Generate report for current screen
  generateScreenReport(screen: string): string {
    const screenActions = this.getScreenActions(screen);
    
    let report = `📊 DEV REPORT: ${screen}\n`;
    report += `Generated: ${new Date().toLocaleString()}\n\n`;
    
    if (screenActions.length === 0) {
      report += "No actions recorded for this screen.\n";
      return report;
    }

    report += "UI Actions & API Calls:\n";
    report += "======================\n\n";

    screenActions.forEach((action, index) => {
      report += `${index + 1}. Button: "${action.buttonId}"\n`;
      report += `   Handler: ${action.handlerName}\n`;
      
      if (action.serviceMethod) {
        report += `   Service: ${action.serviceMethod}\n`;
        report += `   API: ${action.httpMethod} ${action.urlPath}\n`;
        if (action.payloadPreview) {
          report += `   Payload: ${action.payloadPreview}\n`;
        }
      } else {
        report += `   Service: No API call (local state/navigation only)\n`;
      }
      
      report += `   Time: ${new Date(action.timestamp).toLocaleTimeString()}\n\n`;
    });

    return report;
  }

  // Generate full navigation & API wiring report
  generateFullReport(): string {
    const screens = [...new Set(this.actions.map(action => action.screen))];
    
    let report = `🚀 NAVIGATION & API WIRING REPORT\n`;
    report += `Generated: ${new Date().toLocaleString()}\n\n`;
    
    report += `BOTTOM TABS:\n`;
    report += `============\n`;
    report += `Activity → MainAppScreen.tsx\n`;
    report += `Tracking → TrackingScreen.tsx\n`;
    report += `Analytics → AnalyticsScreen.tsx\n`;
    report += `Settings → SettingsScreen.tsx\n\n`;
    
    report += `PER SCREEN ANALYSIS:\n`;
    report += `===================\n\n`;

    screens.forEach(screen => {
      const screenActions = this.getScreenActions(screen);
      report += `${screen}:\n`;
      report += `-`.repeat(screen.length + 1) + `\n`;
      
      screenActions.forEach(action => {
        report += `Button: "${action.buttonId}"\n`;
        report += `  → Handler: ${action.handlerName}\n`;
        
        if (action.serviceMethod) {
          report += `  → Service: ${action.serviceMethod}\n`;
          report += `  → API: ${action.httpMethod} ${action.urlPath}\n`;
        } else {
          report += `  → Service: No API call (local state/navigation only)\n`;
        }
        report += `\n`;
      });
      
      report += `\n`;
    });

    return report;
  }
}

export const devReport = DevReport.getInstance();

