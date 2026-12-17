import { v2 as cloudinary } from "cloudinary";

export function getCloudinaryServerConfig() {
  const cloudName =
    process.env.CLOUDINARY_CLOUD_NAME?.trim() ||
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim() ||
    "";
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim() || "";
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim() || "";

  return { cloudName, apiKey, apiSecret };
}

export function isCloudinaryServerConfigured(): boolean {
  const { cloudName, apiKey, apiSecret } = getCloudinaryServerConfig();
  return Boolean(cloudName && apiKey && apiSecret);
}

export function configureCloudinary() {
  const { cloudName, apiKey, apiSecret } = getCloudinaryServerConfig();
  if (cloudName && apiKey && apiSecret) {
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });
  }
  return cloudinary;
}

configureCloudinary();

export default cloudinary;

export function buildCloudinaryUrl(
  publicId: string,
  transform = "f_auto,q_auto"
) {
  if (
    !publicId ||
    publicId.startsWith("http://") ||
    publicId.startsWith("https://") ||
    publicId.startsWith("/")
  ) {
    return publicId;
  }

  const cloudName =
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim() ||
    process.env.CLOUDINARY_CLOUD_NAME?.trim();
  if (!cloudName) {
    return publicId;
  }

  return `https://res.cloudinary.com/${cloudName}/image/upload/${transform}/${publicId}`;
}

export function optimizeCloudinaryUrl(url: string): string {
  if (
    !url.includes("res.cloudinary.com/") ||
    !url.includes("/image/upload/") ||
    url.includes("/image/upload/f_auto")
  ) {
    return url;
  }
  return url.replace("/image/upload/", "/image/upload/f_auto,q_auto/");
}

export function extractCloudinaryPublicId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.endsWith("res.cloudinary.com")) return null;
    const marker = "/image/upload/";
    const idx = parsed.pathname.indexOf(marker);
    if (idx === -1) return null;

    const rest = parsed.pathname.slice(idx + marker.length);
    const segments = rest.split("/").filter(Boolean);

    // Skip optional transformation segments (e.g. f_auto,q_auto) and version (v12345)
    let start = 0;
    while (start < segments.length) {
      const seg = segments[start];
      if (seg.includes(",") || /^v\d+$/.test(seg)) {
        start += 1;
      } else {
        break;
      }
    }

    const joined = segments.slice(start).join("/");
    if (!joined) return null;
    return joined.replace(/\.[a-zA-Z0-9]+$/, "");
  } catch {
    return null;
  }
}
