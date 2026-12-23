/** Wizard draft: kept in this browser at every keystroke and in the account at every step once signed in. */
import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { WIZARD_STEPS, type WizardData, type WizardDraft, type WizardStep } from "@shared/api";
import { api } from "@/lib/api";
import { createApiThunk } from "@/lib/portalThunk";
import { browserTimezone } from "@/lib/time";

export const DRAFT_KEY = "gp_wizard";
export const emptyWizard = (): WizardData => ({
  business_type: null, workspace_name: "", brand_name: "", industry: "", timezone: browserTimezone(), language: null, voice: "", audience: "",
  colors: [], weekly_goal: 3, days: [1, 3, 5], time: "10:00", require_approval: false, invites: [],
});

export function readDraft(): WizardDraft | null {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null") as WizardDraft | null;
    return d && WIZARD_STEPS.includes(d.step) ? { step: d.step, data: { ...emptyWizard(), ...d.data } } : null;
  } catch {
    return null;
  }
}
export function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* private mode */
  }
}

export const saveDraft = createApiThunk("wizard/save", async (d: WizardDraft) => void (await api.put("/wizard/draft", d)));
export const fetchDraft = createApiThunk("wizard/fetch", async () => (await api.get<{ draft: WizardDraft | null }>("/wizard/draft")).data.draft);
export const launchWorkspace = createApiThunk("wizard/launch", async (d: WizardData) => (await api.post<{ tenant_id: number; brand_id: number; invites_skipped: number }>("/wizard/launch", d)).data);

interface State extends WizardDraft {
  busy: boolean;
  error: string | null;
  /** Something was typed in this browser: an older draft from the account must not replace it. */
  touched: boolean;
}
const initial = (): State => {
  const d = readDraft();
  return { step: d?.step ?? "type", data: d?.data ?? emptyWizard(), busy: false, error: null, touched: Boolean(d) };
};

const slice = createSlice({
  name: "wizard",
  initialState: initial,
  reducers: {
    patchWizard(s, a: PayloadAction<Partial<WizardData>>) {
      Object.assign(s.data, a.payload);
      s.touched = true;
    },
    goTo(s, a: PayloadAction<WizardStep>) {
      s.step = a.payload;
      s.error = null;
      s.touched = true;
    },
    resetWizard: () => ({ step: "type" as const, data: emptyWizard(), busy: false, error: null, touched: false }),
  },
  extraReducers: (b) => {
    b.addCase(fetchDraft.fulfilled, (s, a) => {
      if (a.payload && !s.touched) {
        s.step = a.payload.step;
        s.data = { ...emptyWizard(), ...a.payload.data };
      }
    })
      .addCase(launchWorkspace.pending, (s) => {
        s.busy = true;
        s.error = null;
      })
      .addCase(launchWorkspace.fulfilled, (s) => {
        s.busy = false;
      })
      .addCase(launchWorkspace.rejected, (s, a) => {
        s.busy = false;
        s.error = a.payload ?? "errors.server";
      });
  },
});
export const { patchWizard, goTo, resetWizard } = slice.actions;
export default slice.reducer;
