/** Reference-based reconstructions, not surveyed or licensed photogrammetry.
 * Distinct entrance types, station names, ceramic colours and platform layouts
 * follow the TTC station pages and dated public photographic references. */
export const STATION_PROFILES={
 coxwell:{name:'COXWELL',address:'355 Strathmore Boulevard',entrance:'pavilion',tile:'#dedbd2',trim:'#235844',ceiling:'#babcb5',source:'https://www.ttc.ca/subway-stations/coxwell-station'},
 bloor:{name:'BLOOR–YONGE',address:'20 Bloor Street East',entrance:'tower',tile:'#ebe9e1',trim:'#355c43',ceiling:'#d0cec4',source:'https://www.ttc.ca/subway-stations/bloor-yonge-station'},
 nyc:{name:'NORTH YORK CENTRE',address:'5095 Yonge Street · Empress Walk',entrance:'mall',tile:'#e5e4de',trim:'#233b66',ceiling:'#3e6188',source:'https://www.ttc.ca/en/subway-stations/north-york-centre-station'}
} as const;
export type StationProfile=typeof STATION_PROFILES[keyof typeof STATION_PROFILES];
export const stationProfile=(id:string):StationProfile|undefined=>STATION_PROFILES[id as keyof typeof STATION_PROFILES];
export const centerPlatform=(stop:string,line:string)=>stop==='bloor'&&line==='2';
/** Connected pedestrian approach, not a claimed survey-grade doorway. */
export const MAPPED_STATION={area:'east-york',stop:'coxwell',node:475} as const;

/** Only three entrances have individual photo-based profiles. Other stations
 * share a clearly identified, station-named entrance design for the playtest. */
export function stationDesign(id:string,name:string){return stationProfile(id)||{name:name.toUpperCase(),address:'TTC · Subway entrance',entrance:'pavilion' as const,tile:'#e2dfd6',trim:'#365d50',ceiling:'#c7c8c0',source:''};}
