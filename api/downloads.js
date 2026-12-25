// Vercel serverless function: returns live Android APK download count from
// GitHub Releases for the landing page. Cached at the edge for 60 seconds so
// bursts never hit GitHub's unauthenticated rate limit.

const RELEASES_URL = 'https://api.github.com/repos/carlotata/TOMO/releases';

const NATIVE_ORIGINS = new Set([
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
]);

function corsHeaders(request) {
  const origin = request.headers.get('origin') || '';
  if (!NATIVE_ORIGINS.has(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

export async function OPTIONS(request) {
  return new Response(null, {
    status: 204,
    headers: {
      'Cache-Control': 'no-store',
      ...corsHeaders(request),
    },
  });
}

export async function GET(request) {
  try {
    const headers = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'tomo-kitchen-landing',
    };
    if (process.env.GITHUB_TOKEN) {
      headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
    }

    const upstream = await fetch(RELEASES_URL, {
      headers,
      signal:
        typeof AbortSignal.timeout === 'function'
          ? AbortSignal.timeout(8000)
          : undefined,
    });

    if (!upstream.ok) {
      return Response.json(
        { ok: false, downloads: null, error: 'upstream_error' },
        {
          status: 502,
          headers: {
            'Cache-Control': 'no-store',
            ...corsHeaders(request),
          },
        }
      );
    }

    const releases = await upstream.json();
    let downloads = 0;
    let latestTag = 'apk';

    if (Array.isArray(releases)) {
      for (const release of releases) {
        if (!release || !Array.isArray(release.assets)) continue;
        for (const asset of release.assets) {
          if (
            asset &&
            typeof asset.name === 'string' &&
            asset.name.toLowerCase().endsWith('.apk')
          ) {
            downloads += Number(asset.download_count) || 0;
            if (release.tag_name) latestTag = release.tag_name;
          }
        }
      }
    }

    return Response.json(
      {
        ok: true,
        downloads,
        tag: latestTag,
        updatedAt: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600',
          ...corsHeaders(request),
        },
      }
    );
  } catch {
    return Response.json(
      { ok: false, downloads: null, error: 'upstream_unreachable' },
      {
        status: 502,
        headers: {
          'Cache-Control': 'no-store',
          ...corsHeaders(request),
        },
      }
    );
  }
}
