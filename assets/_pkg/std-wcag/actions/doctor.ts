/*
---
name: doctor
title: "Say what a follower of std-wcag lacks, which fix repairs it, and what to run next (changes nothing)"
helper: doctor
effect: read
---
*/
// `doctor [folder]... [--roots a,b]`: for each follower (default: the working folder) the band, the fill: markers
// left, each finding with its fix, and the one command to run next.
import { doctorMain } from '../../std-standard/lib/kit.ts';
import { standard } from '../standard/check.ts';

process.exitCode = await doctorMain(standard);
