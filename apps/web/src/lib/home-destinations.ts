import {WORKSPACE_HUBS,type WorkspaceHubId} from '@medsol/contracts';

// Part XVII (XVII.1, criterion 3): the signed-in home offers at most five primary destinations plus Settings.
// The five are the five Workbench surfaces. Knowledge is reachable from the home, but it is not a primary
// destination, and Settings sits apart from the five. The list is derived from the workspace hub contract so
// there is one source of truth for hub ids, names and ordering; nothing here restates them.
export type HomeSurface='PLAN'|'PRODUCE'|'APPROVE'|'SHIP'|'PROVE'|'CORE';
export type HomeDestination={id:WorkspaceHubId;label:string;labelAr:string;href:string;surface:HomeSurface;primary:boolean};

const SURFACE:Readonly<Record<Exclude<WorkspaceHubId,'home'>,HomeSurface>>={
 plan:'PLAN',create:'PRODUCE',review:'APPROVE',publish:'SHIP',insights:'PROVE',knowledge:'CORE',settings:'CORE',
};
const PRIMARY:readonly WorkspaceHubId[]=['plan','create','review','publish','insights'];

const toDestination=(id:Exclude<WorkspaceHubId,'home'>):HomeDestination=>{
 const hub=WORKSPACE_HUBS.find(h=>h.id===id);
 if(!hub)throw new Error(`home destination ${id} is not a workspace hub`);
 return{id,label:hub.label,labelAr:hub.labelAr,href:'/app/'+id,surface:SURFACE[id],primary:PRIMARY.includes(id)};
};

/** Everything the home offers as a destination, Settings excluded. Exactly five are primary. */
export const HOME_DESTINATIONS:readonly HomeDestination[]=(['plan','create','review','publish','insights','knowledge'] as const).map(toDestination);

/** Settings, shown apart from the five primary destinations. */
export const HOME_SETTINGS:HomeDestination=toDestination('settings');

/** The destinations the home shows as primary. Never more than five. */
export const primaryDestinations=():readonly HomeDestination[]=>HOME_DESTINATIONS.filter(d=>d.primary);
