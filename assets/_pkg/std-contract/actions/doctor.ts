/*
---
name: doctor
title: "Say what a contract lacks, which fix repairs it, and what to run next (changes nothing)"
helper: doctor
effect: read
---
*/
// `doctor [folder]... [--roots a,b]`: for each contract (default: the working folder) the band, the markers left to
// fill, each finding with its fix, and the one command to run next.
import { doctorMain } from '../../std-standard/lib/kit.ts';
import { standard } from '../standard/check.ts';

process.exitCode = await doctorMain(standard);
