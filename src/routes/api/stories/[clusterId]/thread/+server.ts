import { GET as proxyGET } from '$lib/server/proxy';

export const GET = proxyGET('/stories/[clusterId]/thread');