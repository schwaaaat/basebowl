import { execSync } from 'node:child_process'

const git=(args:string)=>execSync('git '+args,{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()

/** major.minor.commits-hash, so what is on screen names the exact source. Uncommitted edits say so. */
export function buildVersion(){
  let id='1.0-local'
  try{
    id='1.'+git('rev-list --count HEAD')+'-'+git('rev-parse --short HEAD')
    if(git('status --porcelain --untracked-files=no'))id+='-dirty'
  }catch{}
  return 'build '+id+' · '+new Date().toISOString().slice(0,16).replace('T',' ')+' UTC'
}
