// Aba "Buscar YouTube" das Thumbnails: procura vídeos para usar a capa como referência.
// { q: string } -> { videos: [{ id, title, channel, thumb }] }
// Precisa da variável YOUTUBE_API_KEY (YouTube Data API v3, gratuita até a cota diária).
import { corsHeaders, getUser, json } from "../_shared/supabase.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const user = await getUser(req);
  if (!user) return json({ error: "Não autenticado" }, 401);

  const { q } = await req.json().catch(() => ({ q: "" }));
  const query = String(q ?? "").trim().slice(0, 120);
  if (query.length < 2) return json({ error: "Digite o que você quer buscar" }, 400);

  const key = Deno.env.get("YOUTUBE_API_KEY");
  if (!key) return json({ error: "A busca do YouTube ainda não foi configurada. Cole o link do vídeo na aba Clonar capa." }, 500);

  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.search = new URLSearchParams({ part: "snippet", type: "video", maxResults: "12", q: query, regionCode: "BR", relevanceLanguage: "pt", key }).toString();
  const r = await fetch(url);
  if (!r.ok) {
    console.error("youtube", r.status, await r.text().catch(() => ""));
    return json({ error: "A busca do YouTube falhou. Tente de novo mais tarde." }, 502);
  }
  const data = await r.json();
  // deno-lint-ignore no-explicit-any
  const videos = (data.items ?? []).map((it: any) => ({
    id: it.id?.videoId,
    title: it.snippet?.title ?? "",
    channel: it.snippet?.channelTitle ?? "",
    thumb: `https://i.ytimg.com/vi/${it.id?.videoId}/hqdefault.jpg`,
  })).filter((v: { id?: string }) => v.id);
  return json({ videos });
});
