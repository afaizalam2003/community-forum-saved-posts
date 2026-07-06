"use client";

import { demoUsers } from "@/lib/api-client";
import { useActingAs, useI18n } from "@/components/providers";

/**
 * Login is stubbed (SPEC §8): this swaps the x-user-id header the api-client
 * sends, making every authz branch demoable — switch to Bea and open
 * Databases 101 to see the 403 path, switch to Mona to see moderator access.
 */
export function ActingAsSelect() {
  const { user, setUser } = useActingAs();
  const { t } = useI18n();

  return (
    <label className="control">
      {t("topbar.actingAs")}
      <select
        value={user.id}
        onChange={(e) => {
          const next = demoUsers.find((u) => u.id === e.target.value);
          if (next) setUser(next);
        }}
      >
        {demoUsers.map((u) => (
          <option key={u.id} value={u.id}>
            {u.name}
            {u.role === "moderator" ? " ✳" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}
