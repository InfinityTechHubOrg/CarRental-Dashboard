import { buildRoute, type RouteGeometry, type RoutePath } from "@/lib/simulation/routeFollower";
import { ROUTE_DEFS } from "./route-defs";
import abuDhabiCornicheLoop from "./routes/abu-dhabi-corniche-loop.json";
import alainJebelHafeet from "./routes/alain-jebel-hafeet.json";
import dubaiFujairahE84 from "./routes/dubai-fujairah-e84.json";
import dubaiHattaE44 from "./routes/dubai-hatta-e44.json";
import dubaiSharjahE11 from "./routes/dubai-sharjah-e11.json";
import dxbAirportLoop from "./routes/dxb-airport-loop.json";
import jebelaliDubaimall from "./routes/jebelali-dubaimall.json";
import jumeirahBeachRoadLoop from "./routes/jumeirah-beach-road-loop.json";
import marinaDowntown from "./routes/marina-downtown.json";
import palmJumeirah from "./routes/palm-jumeirah.json";
import rakJebelJais from "./routes/rak-jebel-jais.json";
import sheikhZayedRoadDxbAuh from "./routes/sheikh-zayed-road-dxb-auh.json";
import yasSaadiyat from "./routes/yas-saadiyat.json";

/** Road geometry generated at build time by `npm run fetch-routes` — never fetched at runtime. */
const GEOMETRY: Record<string, RouteGeometry> = {
  "abu-dhabi-corniche-loop": abuDhabiCornicheLoop as RouteGeometry,
  "alain-jebel-hafeet": alainJebelHafeet as RouteGeometry,
  "dubai-fujairah-e84": dubaiFujairahE84 as RouteGeometry,
  "dubai-hatta-e44": dubaiHattaE44 as RouteGeometry,
  "dubai-sharjah-e11": dubaiSharjahE11 as RouteGeometry,
  "dxb-airport-loop": dxbAirportLoop as RouteGeometry,
  "jebelali-dubaimall": jebelaliDubaimall as RouteGeometry,
  "jumeirah-beach-road-loop": jumeirahBeachRoadLoop as RouteGeometry,
  "marina-downtown": marinaDowntown as RouteGeometry,
  "palm-jumeirah": palmJumeirah as RouteGeometry,
  "rak-jebel-jais": rakJebelJais as RouteGeometry,
  "sheikh-zayed-road-dxb-auh": sheikhZayedRoadDxbAuh as RouteGeometry,
  "yas-saadiyat": yasSaadiyat as RouteGeometry,
};

export const ROUTES: Record<string, RoutePath> = Object.fromEntries(ROUTE_DEFS.map((d) => [d.id, buildRoute(d, GEOMETRY[d.id]!)]));
export const ROUTE_IDS = ROUTE_DEFS.map((d) => d.id);
