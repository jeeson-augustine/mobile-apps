# Textly on-device OCR (Apple Vision). Author: Jeeson Augustine · co-author: Claude (Anthropic).
Pod::Spec.new do |s|
  s.name           = 'TextlyOcr'
  s.version        = '1.0.0'
  s.summary        = 'On-device text recognition for Textly using Apple Vision'
  s.description    = 'Recognises printed and handwritten text in images with VNRecognizeTextRequest.'
  s.license        = 'UNLICENSED'
  s.author         = 'Jeeson Augustine'
  s.homepage       = 'https://github.com/jeeson-augustine/mobile-apps'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/jeeson-augustine/mobile-apps.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'Vision'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES'
  }

  s.source_files = '**/*.{h,m,swift}'
end
