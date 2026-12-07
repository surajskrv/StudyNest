const YT_HIGH_RES_THUMB_PATTERN =
    /^(https:\/\/i\.ytimg\.com\/vi(?:_webp)?\/[a-zA-Z0-9_-]+\/)(?:maxresdefault|sddefault|hqdefault)(\.(?:jpg|webp)(?:\?.*)?)$/i;

/**
 * Downscales high-resolution YouTube thumbnail URLs (`maxresdefault`, `sddefault`, `hqdefault`)
 * to `mqdefault` (320x180) for card grids so lists transfer ~5x less image weight.
 */
export function toGridThumbnailUrl(url: string): string {
    if (!url) return url;
    return url.replace(YT_HIGH_RES_THUMB_PATTERN, '$1mqdefault$2');
}
