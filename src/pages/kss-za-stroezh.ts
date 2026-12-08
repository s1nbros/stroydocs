/** Old page that Google indexed before it was removed: send visitors (with or without the trailing slash) to the home page. */
import type { APIRoute } from "astro";

export const prerender = false;

export const GET: APIRoute = () => new Response(null, { status: 301, headers: { Location: "/" } });
