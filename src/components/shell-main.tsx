// The centre of the app shell (specs/tanda-feedback-fede CA1): the screen, the first company, or — when the person
// could not be read — the error with «Reintentar». «Crea una empresa» only follows a read that worked.
import type { ReactNode } from "react";
import { OrgOnboarding } from "@/components/org-onboarding";
import { ScreenState } from "@/components/page";
import { useMe } from "@/hooks/use-me";

export function ShellMain({ outlet }: { outlet: ReactNode }) {
  const { data: me, error, isPending, refetch } = useMe();
  if (!me)
    return (
      <div className="px-6 lg:px-10">
        <ScreenState isPending={isPending} error={error} refetch={refetch}>
          {null}
        </ScreenState>
      </div>
    );
  if (!me.currentOrg) return <OrgOnboarding memberships={me.memberships} archived={me.archived} />;
  return <>{outlet}</>;
}
