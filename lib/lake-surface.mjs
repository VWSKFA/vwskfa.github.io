const root = 'https://planetarycomputer.microsoft.com/api/';
const point = [145.100, -36.555];
const bands = ['lwir11', 'qa_pixel', 'qa', 'cdist', 'qa_radsat'];

export function waterSample(scene, sample) {
  if (!bands.every((band,i) => sample.band_names?.[i] === band + '_b1') ||
      !point.every((v,i) => sample.coordinates?.[i] === v) ||
      !sample.values?.every(Number.isInteger) || sample.values.length !== bands.length) return null;
  const [dn, mask, uncertainty, cloudDistance, saturation] = sample.values;
  // USGS Collection 2: bit 7 water, bit 6 clear, bits 0–5 fill/cloud/shadow/snow.
  // Local display filters: at least 1 km from cloud and reported uncertainty <= 2 K.
  if (dn < 1 || (mask & 192) !== 192 || (mask & 63) || saturation !== 0 ||
      uncertainty < 0 || uncertainty > 200 || cloudDistance < 100) return null;
  const metadata = scene.assets.lwir11['raster:bands']?.[0];
  if (metadata?.unit !== 'kelvin' || metadata.scale !== 0.00341802 || metadata.offset !== 149) return null;
  return {celsius:Math.round((dn * metadata.scale + metadata.offset - 273.15)*10)/10,
    time:scene.properties.datetime, scene:scene.id, lon:point[0], lat:point[1],
    uncertainty:uncertainty/100};
}

export async function findSurface(previous, now = new Date()) {
  const query = new URL(root+'stac/v1/search');
  query.search = new URLSearchParams({collections:'landsat-c2-l2',bbox:'145.099,-36.556,145.101,-36.554',
    limit:'40', datetime:new Date(now.getTime()-60*86400000).toISOString()+'/'+now.toISOString()});
  async function json(url) {
    const r = await fetch(url,{signal:AbortSignal.timeout(10000)});
    if (!r.ok) throw Error('Satellite service HTTP '+r.status);
    return r.json();
  }
  const result=await json(query);
  const scenes=result.features.filter(s=>/^LC0[89]_L2SP_.*_T1$/.test(s.id) &&
    bands.every(key=>s.assets[key]) && Date.parse(s.properties.datetime)<=now.getTime())
    .sort((a,b)=>Date.parse(b.properties.datetime)-Date.parse(a.properties.datetime));
  for(const scene of scenes) {
    if(previous && Date.parse(scene.properties.datetime)<=Date.parse(previous.time)) break;
    const url=new URL(root+'data/v1/item/point/'+point.join(','));
    url.searchParams.set('collection','landsat-c2-l2');
    url.searchParams.set('item',scene.id);
    for(const band of bands) url.searchParams.append('assets',band);
    const reading=waterSample(scene,await json(url));
    if(reading) return reading;
  }
  return previous;
}
