/*
---
name: doctor
title: "Say what a standard lacks of the kit, which fix repairs it, and what to run next (changes nothing)"
helper: doctor
effect: read
---
*/
// `doctor [folder]... [--roots a,b]`: for each standard (default: the working folder) the band, the fill: markers
// left, each finding with its fix, and the one command to run next.
import { doctorMain } from '../lib/kit.ts';
import { standard } from '../standard/check.ts';

process.exitCode = await doctorMain(standard);
