/*
---
name: doctor
title: "Say where a package's norms stand: the band, the fill: markers, each finding with its fix, and what to run next (changes nothing)"
helper: doctor
effect: read
---
*/
// `doctor [folder]... [--roots a,b]`: for each package (default: the working folder) the band of its rule pages by
// norms-core, the markers left to fill, each finding with the fix that repairs it, and the one command to run next.
import { doctorMain } from '../../std-standard/lib/kit.ts';
import { standard } from '../standard/check.ts';

process.exitCode = await doctorMain(standard);
