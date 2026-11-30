# Renders the Vietnamese announcer lines with the offline Windows voice (needs ffmpeg on PATH).
# Usage: powershell -ExecutionPolicy Bypass -File scripts/make_voice.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$out = Join-Path $root 'assets\game\voice'
New-Item -ItemType Directory -Force $out | Out-Null
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$voice = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.Language -eq 'vi-VN' } | Select-Object -First 1
if (-not $voice) { throw 'Windows chưa cài giọng tiếng Việt (vi-VN).' }
$synth.Voice = $voice
$synth.Options.SpeakingRate = 1.12
$lines = Get-Content (Join-Path $PSScriptRoot 'voice-lines.json') -Raw -Encoding UTF8 | ConvertFrom-Json
foreach ($line in $lines.PSObject.Properties) {
    $op = $synth.SynthesizeTextToStreamAsync($line.Value)
    $task = $asTask.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream]).Invoke($null, @($op))
    $stream = $task.Result
    $reader = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($stream.GetInputStreamAt(0))
    $wav = Join-Path $env:TEMP ("oa-voice-" + $line.Name + '.wav')
    $file = [System.IO.File]::Create($wav); $reader.CopyTo($file); $file.Close()
    & ffmpeg -y -loglevel error -i $wav -af 'silenceremove=start_periods=1:start_threshold=-50dB,volume=1.6' -b:a 96k (Join-Path $out ($line.Name + '.mp3'))
    Remove-Item $wav
}
Write-Output "Done: $out"
