import {describe,expect,it} from 'vitest';
import {WORKSPACE_HUBS} from '@medsol/contracts';
import {HOME_DESTINATIONS,HOME_SETTINGS,primaryDestinations} from './home-destinations';

const REGISTRY_ID=/(?<![A-Za-z0-9-])(?:(?:E|WF|S|B)\d{2}|AG-[A-Z]+)(?![A-Za-z0-9-])/;

describe('Part XVII XVII.1 home destinations',()=>{
 it('shows five primary destinations plus Settings',()=>{
  expect(primaryDestinations()).toHaveLength(5);
  expect(HOME_DESTINATIONS).toHaveLength(6);
  expect(HOME_SETTINGS.id).toBe('settings');
  expect(HOME_SETTINGS.primary).toBe(false);
  expect(HOME_DESTINATIONS.some(d=>d.id==='settings')).toBe(false);
 });
 it('names hubs, not engines, and takes its names from the hub contract',()=>{
  for(const d of [...HOME_DESTINATIONS,HOME_SETTINGS]){
   const hub=WORKSPACE_HUBS.find(h=>h.id===d.id);
   expect(hub,d.id).toBeDefined();
   expect(d.href).toBe('/app/'+d.id);
   expect(d.label).toBe(hub!.label);
   expect(d.labelAr).toBe(hub!.labelAr);
   expect(d.label).not.toMatch(REGISTRY_ID);
  }
 });
 it('keeps the five workbench surfaces once each and Knowledge out of the primaries',()=>{
  expect(primaryDestinations().map(d=>d.surface).sort()).toEqual(['APPROVE','PLAN','PRODUCE','PROVE','SHIP']);
  expect(HOME_DESTINATIONS.filter(d=>!d.primary).map(d=>d.id)).toEqual(['knowledge']);
 });
});
