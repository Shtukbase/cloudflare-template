// The adapter of the fake follower (checks.md section 4): a fresh frame per case.
import type { LayoutSubject } from '../suite.ts';
import { fakeDeclaration, fakeFrame } from './fake-layout.ts';

export const runsOn = ['any'];
export const features = ['frame'];

export async function create(): Promise<{ subject: LayoutSubject }> {
  return { subject: { declaration: fakeDeclaration, frame: fakeFrame() } };
}
