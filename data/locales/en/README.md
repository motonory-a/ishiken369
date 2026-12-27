英語271・272の校了分を30件以内の配列で *.json へ。部員は n(整数), name, stoneJa(日本語原本と同一), stone, body, reviewed:true。読み物は stoneJa, stone, body, reviewed:true。本文内の改行で段落。人の校閲前は入れない。部員未着時は一覧も出さない。
node tools/build_zukan.cjs → node tools/build_zukan.cjs --check → node tests/intl.cjs

271の受領原稿は校了まで reviewed:false のまま下書きで確認。公開前は必ず node tools/build_zukan.cjs --check --release を実行。未校了分があれば停止。
