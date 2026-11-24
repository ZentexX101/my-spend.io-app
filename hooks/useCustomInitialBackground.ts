import { useEffect, useState } from "react";
import { useAuth } from "@/providers/AuthContexProvider";
import { useCatalog } from "@/providers/CatalogProvider";
import { badgeColorKey, getBadgeColor } from "@/utils/badgeColorStorage";
import { customInitialBackground } from "@/utils/customInitial";
import type { CatalogType } from "@/utils/catalog";

export function useCustomInitialBackground(
  group: CatalogType,
  item: { id?: string; name: string; color?: string },
  enabled = true,
) {
  const { user, isLoading } = useAuth();
  const { custom, loading: catalogLoading } = useCatalog();
  // Financial records sometimes contain a name as ID; resolve the canonical catalog ID.
  const canonical = custom.find(
    (row) =>
      row.type === group &&
      (row.id === item.id ||
        row.name.trim().toLowerCase() === item.name.trim().toLowerCase()),
  );
  const backend = customInitialBackground(canonical?.color ?? item.color);
  const key =
    !isLoading && !catalogLoading && user?.userId && enabled
      ? badgeColorKey(
          user.userId,
          group,
          canonical?.id || item.id || item.name.trim().toLowerCase(),
        )
      : undefined;
  const [saved, setSaved] = useState<{ key: string; color: string }>();
  useEffect(() => {
    if (!key || backend) return;
    let active = true;
    void getBadgeColor(key)
      .then((color) => {
        if (active) setSaved({ key, color });
      })
      .catch(() => {
        // A failed read must never overwrite an existing assignment. Retry on remount.
        if (active) setSaved({ key, color: "#008457" });
      });
    return () => {
      active = false;
    };
  }, [key, backend]);
  // Never flash a different account/item's cached color while storage is loading.
  return enabled
    ? (backend ?? (saved?.key === key ? saved?.color : undefined))
    : undefined;
}
