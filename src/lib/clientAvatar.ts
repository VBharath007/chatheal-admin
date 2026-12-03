import type { RecordData } from "./api";

const FEMALE_AVATAR = "/images/avatar-priya.jpg";
const MALE_AVATAR = "/images/avatar-bharath.jpg";
const ALT_MALE_AVATAR = "/images/avatar-karthik.jpg";

const NAMED_AVATARS: Record<string, string> = {
  client: MALE_AVATAR,
  bharath: MALE_AVATAR,
  priya: FEMALE_AVATAR,
  "priya sharma": FEMALE_AVATAR,
  karthik: ALT_MALE_AVATAR,
  "karthik raman": ALT_MALE_AVATAR,
};

export interface AvatarLookupInput {
  id?: string;
  name?: string;
  gender?: string;
  clients?: RecordData[];
  fallbackIndex?: number;
}

/**
 * Resolves a client portrait consistently across Admin screens using their
 * clinical profile gender first, then known demo identities.
 */
export function resolveClientAvatar({
  id,
  name,
  gender,
  clients,
  fallbackIndex,
}: AvatarLookupInput): string {
  const idKey = String(id ?? "").trim().toLowerCase();
  const nameKey = String(name ?? "").trim().toLowerCase();

  const matchedClient = clients?.find(
    (c) =>
      (idKey && String(c.id ?? "").trim().toLowerCase() === idKey) ||
      (nameKey && String(c.name ?? "").trim().toLowerCase() === nameKey),
  );

  const rawGender = String(
    gender ||
      matchedClient?.gender ||
      matchedClient?.assessment?.gender ||
      "",
  )
    .trim()
    .toLowerCase();

  if (rawGender === "female" || rawGender === "f" || rawGender === "woman") {
    return FEMALE_AVATAR;
  }
  if (rawGender === "male" || rawGender === "m" || rawGender === "man") {
    return NAMED_AVATARS[idKey] || NAMED_AVATARS[nameKey] || MALE_AVATAR;
  }

  if (idKey && NAMED_AVATARS[idKey]) return NAMED_AVATARS[idKey];
  if (nameKey && NAMED_AVATARS[nameKey]) return NAMED_AVATARS[nameKey];

  if (typeof fallbackIndex === "number") {
    return fallbackIndex % 2 === 0 ? MALE_AVATAR : FEMALE_AVATAR;
  }
  return FEMALE_AVATAR;
}
