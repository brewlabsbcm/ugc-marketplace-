import { build } from './apply.mjs';
import fs from 'fs';
const { results } = await build(process.argv[2], ()=>{});
fs.writeFileSync('applylog.json', JSON.stringify(results));
