# Run this from an extracted copy in a permanent development folder.
[CmdletBinding()]
param([switch]$Plan, [switch]$SetupOnly, [string]$SecondCodexProvider = '', [string]$GeminiModel = '')
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$roles = @('claude','engine','gemini','grok')
if ($Plan) {
  Write-Output 'Existing director: Codex / GPT-6.3 Astra -> main'
  Write-Output 'Engine: Codex 2 / GPT-6.3 Astra. Claude: gameplay plus integrated review.'
  foreach ($role in $roles) {
    if (!(Test-Path "team/$role.md")) {throw "Missing $role instructions"}
    $branch = if ($role -eq 'codex') {'main'} else {"dbl/$role"}
    Write-Output "$role -> $branch -> team/$role.md"
  }
  return
}
function Invoke-DblPaseo {
  $body = & paseo @args --json
  if ($LASTEXITCODE -ne 0) {throw "Paseo failed. $($body -join ' ')"}
  $object = ($body -join [Environment]::NewLine) | ConvertFrom-Json
  if ($object -is [PSCustomObject] -and $object.error) {throw $object.error.message}
  if ($object -is [PSCustomObject] -and $null -ne $object.data) {return $object.data}
  return $object
}
function Invoke-DblGit {
  $result = & git @args
  if ($LASTEXITCODE -ne 0) {throw "Git failed while running $args"}
  return $result
}
if ($PSScriptRoot -like "$env:TEMP\*") {throw 'Extract to a permanent folder first.'}
$providers = @(Invoke-DblPaseo provider ls)
$available = @($providers | Where-Object { $_.enabled -ne 'Disabled' -and $_.status -in @('available','ready') } | ForEach-Object { $_.provider })
$id = @{claude='claude';engine=$SecondCodexProvider;gemini='antigravity';grok='grok'}
if ('gemini' -in $available) {$id.gemini='gemini'}
if ('grok' -notin $available -and 'grok-build' -in $available) {$id.grok='grok-build'}
if (!(Test-Path .git) -or !(Test-Path package.json) -or !(Test-Path src/rules.ts)) {throw "Lead must commit the starter modules first."}
$root = (Invoke-DblGit rev-parse --show-toplevel).Replace('/','\')
if ($root -ne $PSScriptRoot -or (Invoke-DblGit branch --show-current) -ne 'main') {throw 'Run from the Basebowl main checkout.'}
if (Invoke-DblGit status --porcelain) {throw 'Commit your edits before branching.'}
[void](New-Item -ItemType Directory -Force -Path .local)
$project = @(Invoke-DblPaseo project ls | Where-Object { $_.path -and $_.path.Replace('/','\') -eq $root })
if (!$project.Count) {$project = @(Invoke-DblPaseo project create $root)}
if ($project.Count -ne 1 -or !$project[0].projectId) {throw 'Cannot resolve a unique Paseo project.'}
$projectId = $project[0].projectId
$workspaces = @(Invoke-DblPaseo workspace ls)
$todo = @()
$skipped = @()
foreach ($role in $roles) {
  $engineModel = 'gpt-6.3-astra'
  if ($role -eq 'engine' -and !$SetupOnly -and !(Test-Path '.local/engine-launch.json')) {
    try {
      if (!$SecondCodexProvider) {
        $choices = @($providers | Where-Object {
          $_.provider -in $available -and $_.provider -like 'codex-*' -and $_.label -match 'Codex\s*2\b'
        })
        if ($choices.Count -ne 1) { throw 'Specify the separate provider ID via -SecondCodexProvider.' }
        $id.engine = $choices[0].provider
      }
      if ($id.engine -eq 'codex' -or $id.engine -notin $available -or $id.engine -notlike 'codex-*') {
        throw 'Codex 2 must be a separate available Codex provider.'
      }
      $engineModels = @(Invoke-DblPaseo provider models $id.engine)
      if ($engineModel -notin $engineModels.id) { throw 'Codex 2 does not list gpt-6.3-astra. No substitution.' }
    } catch {
      $skipped += $role
      Write-Warning $_.Exception.Message
      continue
    }
  }
  $state = ".local/$role-workspace.json"
  if (Test-Path $state) {
    $ws = Get-Content $state -Raw | ConvertFrom-Json
    if ($ws.workspaceId -notin $workspaces.workspaceId) {throw "Workspace changed. Inspect $state before continuing."}
  } else {
      $ws = Invoke-DblPaseo workspace create --isolation worktree --project $projectId --base refs/heads/main --new-branch "dbl/$role" --title "Basebowl - $role"
    if (!$ws.workspaceId) {throw "Paseo did not return a workspace for $role."}
    $ws | ConvertTo-Json | Set-Content -Encoding utf8 $state
  }
  Write-Host "$role workspace $($ws.cwd)"
  if ($SetupOnly) {continue}
  if (Test-Path ".local/$role-launch.json") {
    $prior = Get-Content ".local/$role-launch.json" -Raw | ConvertFrom-Json
    if (!$prior.agentId) {$skipped += $role; Write-Warning "Check pending $role job before any retry."}
    continue
  }
  $provider = $id[$role]
  if ($provider -notin $available) {$skipped += $role; Write-Warning "Provider $provider unavailable"; continue}
  $options = @()
  if ($role -eq 'engine') { $options = @('--model',$engineModel) }
  if ($role -eq 'gemini') {
    try { $models = @(Invoke-DblPaseo provider models $provider) } catch { $skipped += $role; Write-Warning $_.Exception.Message; continue }
      if (!$GeminiModel) {$GeminiModel = ($models | Where-Object { "$($_.model) $($_.id)" -match 'gemini' -and "$($_.model) $($_.id)" -notmatch 'argon' } | Sort-Object {if ("$($_.model) $($_.id)" -match 'neon') {0} else {1}} | Select-Object -First 1).id}
      $model = $GeminiModel
    if (!$model -or $model -notin $models.id) {$skipped += $role;Write-Warning "Select an available $role model via -GeminiModel. See paseo provider models $provider";continue}
    $options = @('--model',$model)
  }
  $todo += @{role=$role;ws=$ws.workspaceId;provider=$provider;options=$options}
}
foreach ($job in $todo) {
  $role=$job.role
  $receipt=".local/$role-launch.json"
  $options=$job.options
  $message="Work on Basebowl as $role. Read AGENTS.md and team/$role.md and execute that assignment only. Commit locally. No remote pushes or additional agents."
  # Record intent before dispatch. Do not resubmit if the daemon times out.
  New-Item -Path $receipt -ItemType File -Value '{"pending":true}' -ErrorAction Stop | Out-Null
  try {
    $agent=Invoke-DblPaseo run --workspace $job.ws --provider $job.provider @options --title "Basebowl - $role" --no-wait $message
    if (!$agent.agentId) { throw "No verified agent ID for $role" }
  } catch {
    $skipped += $role
    Write-Warning "Unconfirmed dispatch for $role. Inspect pending receipt and live jobs before retry. $_"
    continue
  }
  $agent | ConvertTo-Json -Depth 5 | Set-Content -Encoding utf8 $receipt
  Write-Host "Dispatched $role. See $receipt"
}
if ($skipped.Count) {throw "Some agents were not launched: $skipped. Resolve the reported providers then rerun."}
Write-Host 'Basebowl setup finished. Check jobs in Paseo.'
