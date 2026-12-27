台湾繁体字273・274の校了分を30件以内の配列で *.json へ。部員は n(整数), name, stoneJa(日本語原本と同一), stone, body, reviewed:true。読み物は stoneJa, stone, body, reviewed:true。本文内の改行で段落。人の校閲前は入れない。部員未着時は一覧も出さない。
node tools/build_zukan.cjs → node tools/build_zukan.cjs --check → node tests/intl.cjs
