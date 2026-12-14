import { createContext } from "react";

import type { NotificationContextValue } from "./types";

// Kept outside the provider's refresh boundary so development edits preserve identity.
export const NotificationContext = createContext<
    NotificationContextValue | undefined
>(undefined);
