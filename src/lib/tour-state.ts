// specs/recorrido-guiado: reads and writes of the guided tour with the person's own client (RLS). types.ts is generated
// by Lovable and does not list `user_tour_state` (migration 0124) until it is regenerated, so the table is typed here
// and nothing else is; delete this local type once types.ts has it.
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { OnboardingFacts, TourRow } from "@/lib/tour";

type TourStateDatabase = {
  public: {
    Tables: {
      user_tour_state: {
        Row: TourRow & { user_id: string; updated_at: string };
        Insert: Partial<TourRow> & { user_id: string; updated_at?: string };
        Update: Partial<TourRow> & { user_id?: string; updated_at?: string };
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: Record<never, never>;
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};

// Narrow cast: same client and session, only the schema the generated types do not have yet.
const tourDb = () => supabase as unknown as SupabaseClient<TourStateDatabase>;

/** null = never seen. A failed read (also a missing table) throws, so the tour fails closed. */
export async function readTourRow(userId: string): Promise<TourRow | null> {
  const { data, error } = await tourDb()
    .from("user_tour_state")
    .select("seen_at, dismissed_at, last_step")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Writes only the given columns; returns the error instead of throwing. */
export async function writeTourRow(userId: string, patch: Partial<TourRow>): Promise<unknown> {
  try {
    const { error } = await tourDb()
      .from("user_tour_state")
      .upsert(
        { user_id: userId, ...patch, updated_at: new Date().toISOString() },
        { onConflict: "user_id" },
      );
    return error;
  } catch (error) {
    return error;
  }
}

/** What the auto start needs (S8, D14). Not useOnboarding: that one turns a failed read into «no session». */
export async function readOnboardingFacts(orgId: string, userId: string): Promise<OnboardingFacts> {
  const [org, session] = await Promise.all([
    supabase.from("organizations").select("created_by").eq("id", orgId).maybeSingle(),
    supabase
      .from("onboarding_sessions")
      .select("step")
      .eq("org_id", orgId)
      .eq("user_id", userId)
      .maybeSingle(),
  ]);
  if (org.error) throw org.error;
  if (session.error) throw session.error;
  if (!org.data) throw new Error("No se pudo leer la empresa.");
  return { createdOrg: org.data.created_by === userId, session: session.data };
}
