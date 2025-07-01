# Path Aliases Configuration

This document explains the path alias configuration and usage in the TimeTracker mobile app.

## Overview

Path aliases provide cleaner, more maintainable import statements by using absolute paths instead of relative paths. This makes the code more readable and easier to refactor.

## **Consistent Path Alias Strategy**

We use a **hybrid approach** for maximum clarity and consistency:

### **1. Root Alias for Directories**

Use `@/` for all directory imports:

```typescript
// ✅ Consistent - using root alias
import { useAuth } from "@/context/AuthContext";
import LoginScreen from "@/screens/auth/LoginScreen";
import authService from "@/services/Auth";
import { AuthStackParamList } from "@/navigation/types";
```

### **2. Specific Aliases for Common Files**

Use specific aliases for frequently used files:

```typescript
// ✅ Specific aliases for common imports
import colors from "@colors";
import { horizontalScale, verticalScale } from "@scaleUtils";
```

## Configuration Files

### TypeScript Configuration (`tsconfig.json`)

```json
{
  "compilerOptions": {
    "baseUrl": ".",
    "paths": {
      "@/*": ["./src/*"],
      "@colors": ["src/constants/colors"],
      "@assets": ["src/assets/*"],
      "@components": ["src/components/*"],
      "@navigators": ["src/navigators/*"],
      "@screens": ["src/screens/*"],
      "@services": ["src/services/*"],
      "@helpers": ["src/helpers/*"],
      "@redux": ["src/redux/*"],
      "@utils": ["src/utils/*"],
      "@scaleUtils": ["src/utils/scaleUtils"],
      "@navigation": ["src/navigation/*"],
      "@context": ["src/context/*"]
    }
  }
}
```

### Babel Configuration (`babel.config.js`)

```javascript
module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: [
      [
        "module-resolver",
        {
          root: ["./src"],
          extensions: [".js", ".ios.js", ".android.js"],
          alias: {
            "@": "./src",
            "@assets": "./src/assets",
            "@components": "./src/components",
            "@navigators": "./src/navigators",
            "@screens": "./src/screens",
            "@helpers": "./src/helpers",
            "@services": "./src/services",
            "@redux": "./src/redux",
            "@constants": "./src/constants",
            "@colors": "./src/constants/colors",
            "@scaleUtils": "./src/utils/scaleUtils",
            "@context": "./src/context",
            "@navigation": "./src/navigation",
            "@utils": "./src/utils",
            "@config": "./config",
          },
        },
      ],
    ],
  };
};
```

## **Consistent Usage Pattern**

### **✅ Correct Usage (Consistent)**

#### **Root Alias for Directories**

```typescript
// Context
import { useAuth } from "@/context/AuthContext";

// Services
import authService from "@/services/Auth";

// Screens
import LoginScreen from "@/screens/auth/LoginScreen";
import MainAppScreen from "@/screens/MainAppScreen";

// Navigation
import { AuthStackParamList } from "@/navigation/types";
import RootNavigator from "@/navigation/RootNavigator";

// Components (when created)
import SomeComponent from "@/components/SomeComponent";

// Utils
import { someUtil } from "@/utils/someUtil";
```

#### **Specific Aliases for Common Files**

```typescript
// Colors
import colors from "@colors";

// Scaling utilities
import { horizontalScale, verticalScale, moderateScale } from "@scaleUtils";

// Assets
import logo from "@assets/logo.png";
```

### **❌ Inconsistent Usage (Avoid)**

```typescript
// ❌ Mixing approaches
import { useAuth } from "@context/AuthContext"; // Specific alias
import LoginScreen from "@/screens/auth/LoginScreen"; // Root alias

// ❌ Using specific aliases for directories
import { AuthStackParamList } from "@navigation/types";
import RootNavigator from "@navigation/RootNavigator";
```

## **Why This Strategy?**

### **1. Consistency**

- All directory imports use `@/`
- All specific file imports use `@filename`
- Easy to understand and maintain

### **2. Clarity**

- `@/` clearly indicates it's a directory path
- `@colors` clearly indicates it's a specific file
- No confusion about which approach to use

### **3. Maintainability**

- Easy to add new directories without new aliases
- Specific aliases only for frequently used files
- Consistent pattern across the entire project

## **Available Path Aliases**

### **Root Alias**

- `@/*` - Root source directory (`./src/*`)

### **Specific Aliases (for common files)**

- `@colors` - Color constants (`./src/constants/colors`)
- `@scaleUtils` - Scaling utility functions (`./src/utils/scaleUtils`)
- `@assets` - Assets directory (`./src/assets`)
- `@components` - Reusable components (`./src/components`)
- `@screens` - Screen components (`./src/screens`)
- `@services` - API and business logic services (`./src/services`)
- `@utils` - Utility functions (`./src/utils`)
- `@context` - React Context providers (`./src/context`)
- `@navigation` - Navigation components (`./src/navigation`)
- `@helpers` - Helper functions (`./src/helpers`)
- `@navigators` - Navigation components (`./src/navigators`)
- `@redux` - Redux store and actions (`./src/redux`)
- `@config` - Configuration files (`./config`)

## **Usage Examples**

### **Authentication**

```typescript
// Context
import { useAuth } from "@/context/AuthContext";

// Service
import authService from "@/services/Auth";

// Screens
import LoginScreen from "@/screens/auth/LoginScreen";
import RegisterScreen from "@/screens/auth/RegisterScreen";
```

### **Navigation**

```typescript
// Types
import { AuthStackParamList } from "@/navigation/types";

// Components
import RootNavigator from "@/navigation/RootNavigator";
import AuthNavigator from "@/navigation/AuthNavigator";
```

### **Styling and Utils**

```typescript
// Colors
import colors from "@colors";

// Scaling utilities
import { horizontalScale, verticalScale, moderateScale } from "@scaleUtils";

// General utilities
import { someUtil } from "@/utils/someUtil";
```

### **Components and Screens**

```typescript
// Screens
import MainAppScreen from "@/screens/MainAppScreen";
import ProfileScreen from "@/screens/ProfileScreen";

// Components (when created)
import SomeComponent from "@/components/SomeComponent";
```

## **Migration Guide**

### **Step 1: Update Directory Imports**

Replace relative imports with root alias:

```typescript
// Old
import colors from "../constants/colors";
import { useAuth } from "../context/AuthContext";

// New
import colors from "@colors";
import { useAuth } from "@/context/AuthContext";
```

### **Step 2: Update Navigation Imports**

```typescript
// Old
import { AuthStackParamList } from "../../navigation/types";

// New
import { AuthStackParamList } from "@/navigation/types";
```

### **Step 3: Update Service Imports**

```typescript
// Old
import authService from "../services/Auth";

// New
import authService from "@/services/Auth";
```

### **Step 4: Update Context Imports**

```typescript
// Old
import { useAuth } from "../context/AuthContext";

// New
import { useAuth } from "@/context/AuthContext";
```

## **Best Practices**

### **1. Use Root Alias for Directories**

```typescript
// ✅ Preferred for directories
import { useAuth } from "@/context/AuthContext";
import LoginScreen from "@/screens/auth/LoginScreen";
import authService from "@/services/Auth";
```

### **2. Use Specific Aliases for Common Files**

```typescript
// ✅ Preferred for common files
import colors from "@colors";
import { horizontalScale } from "@scaleUtils";
```

### **3. Consistent Import Order**

```typescript
// 1. React and external libraries
import React from "react";
import { View, Text } from "react-native";

// 2. Third-party libraries
import { Button } from "@rneui/themed";

// 3. Specific aliases (alphabetical)
import colors from "@colors";
import { horizontalScale } from "@scaleUtils";

// 4. Root aliases (alphabetical)
import { useAuth } from "@/context/AuthContext";
import LoginScreen from "@/screens/auth/LoginScreen";
```

### **4. Group Related Imports**

```typescript
// Navigation related
import { StackNavigationProp } from "@react-navigation/stack";
import { AuthStackParamList } from "@/navigation/types";

// Styling related
import colors from "@colors";
import { horizontalScale, verticalScale } from "@scaleUtils";

// Business logic
import { useAuth } from "@/context/AuthContext";
```

## **Benefits of This Strategy**

### **1. **Consistency\*\*

- All directory imports follow the same pattern
- Easy to understand and maintain
- No confusion about which alias to use

### **2. **Scalability\*\*

- Easy to add new directories without new aliases
- Specific aliases only for frequently used files
- Maintains clean import structure

### **3. **Developer Experience\*\*

- Clear indication of import type
- Better IDE support and autocomplete
- Easier to refactor and move files

### **4. **Type Safety\*\*

- TypeScript can better understand the project structure
- Better error messages for missing imports
- Improved IntelliSense support

## **Troubleshooting**

### **Common Issues**

1. **Import Not Found**

   - Check if the path alias is correctly configured in both `tsconfig.json` and `babel.config.js`
   - Ensure the file path is correct
   - Restart the development server

2. **TypeScript Errors**

   - Verify the path alias is in `tsconfig.json`
   - Check if the file extension is correct
   - Ensure the export/import syntax is correct

3. **Babel Errors**
   - Verify the path alias is in `babel.config.js`
   - Check if the module-resolver plugin is installed
   - Restart the Metro bundler

### **Debug Tips**

1. **Check Configuration**

   ```bash
   # Verify TypeScript configuration
   npx tsc --noEmit

   # Check Babel configuration
   npx babel --config-file babel.config.js src/ --out-dir dist/
   ```

2. **IDE Support**

   - Restart your IDE/editor
   - Clear TypeScript cache
   - Reload the project

3. **Development Server**

   ```bash
   # Clear Metro cache
   npx expo start --clear

   # Or for React Native
   npx react-native start --reset-cache
   ```

## **Summary**

**Use `@/` for all directory imports and specific aliases for common files:**

- `@/context/AuthContext` ✅
- `@/screens/auth/LoginScreen` ✅
- `@/services/Auth` ✅
- `@/navigation/types` ✅
- `@colors` ✅
- `@scaleUtils` ✅

This approach provides the best balance of consistency, clarity, and maintainability for the TimeTracker project.
