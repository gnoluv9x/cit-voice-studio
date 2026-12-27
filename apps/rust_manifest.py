"""Bản Windows chính thức và trọng số đã kiểm tra cho VieNeu-TTS-Rust."""

VERSION = "v0.2.8"
ARCHIVE_SHA256 = "423584f9bcc2980082a29f7d098656a8e3cd611370a0b3bd26f3bf688db1f360"
RUNTIME = {
    "assets/voices_v3_turbo.json": "c3afd69af5602cee29f9c29e6b45088aae96a47148139dbc4fcd1f9e1d09a79e",
    "runtime/onnxruntime_providers_shared.dll": "8cea20be64259950cda8643af0ed42c2a424400fc3bb9bb29f9a35cee6b3419f",
    "runtime/onnxruntime.dll": "cb2fa518b18356617f6f9f460c012501da2819ec7e5c1d80bd8f5de20492db0c",
    "LICENSE": "1eb85fc97224598dad1852b5d6483bbcf0aa8608790dcc657a5a2a761ae9c8c6",
    "README.md": "854d451fa4cc6d2a82643ff7ce5a57b1606ac1dd8c4a8e0226b81f40552254c6",
    "vieneu.exe": "4d13ca3177699b7363979802bfa9e049a57564a88dc85e26c672da92039b3d38",
}

TURBO_REVISION = "b5daee790bf7f94da74232259b4d8388dd2b80a7"
TURBO = {
    "denoiser.onnx": (42661414, "b7621953291cfe05e695a9c0ff4255aa2f93239fc17c26627e18b7b6b8f72f0b"),
    "gguf/vieneu-v3-turbo-q8_0.gguf": (187917664, "a60569e5d7dd6f24cbb7bb2e7c472bb988ad19563a4e78f0cc67cc53fd189bb4"),
    "speaker_encoder.onnx": (28303423, "a6ac6a63997761ae2997373e2ee1c47040854b4b759ea41ec48e4e42df0f4d73"),
    "update/config.json": (2152, "a9f8d9c4b4736448ab355d1a98cfe48f5e39aecf2916c37b0806c228612e9a2d"),
    "update/model.safetensors": (247974928, "119003a9e121760d1c3b9b50bd675bfde8d5f3de2b12641cf97a17d3883a5da7"),
    "update/special_tokens_map.json": (1108, "e7ad7c838b1e3c669a85e7caf940c01267e4d2448c99a14228e6d1708d7e99e6"),
    "update/tokenizer.json": (22320, "6cc6bcbe380b8c37bd9f2514e37c5dfa3e00e122c6e3125dae5c4afe48e39158"),
    "update/tokenizer_config.json": (8617, "92275a9c86820184aef42a27439b1aab4605d96a694a1cc6e23970c6152c3fa6"),
}

CODEC_REVISION = "6aa02b01e445cc585582cf0ba480bc3ea6c8dd68"
CODEC = {
    "config.json": (7385, "b38892f8ba00efc18af2ad9eca999c7603f871548c2e7f99258cb1cefc70ee06"),
    "model-00001-of-00001.safetensors": (87922568, "34d9880d805eecb21bde975202b1c256dbd0eb98c8680b9d3aeffd2bc6ac2f67"),
}

NANO_REVISION = "58743fbdfbc6675cfdbe7b6f6d75489660cb16d9"
NANO = {
    "codec_decoder.onnx": (99319941, "b0ab15e7828a39d53679e25b1ba4ba415a61311307202a6323130b9e1cc3029d"),
    "codec_encoder.onnx": (56419417, "195418031f190bf1c72dbfbed8490574754b346769180209a423a96c45caab98"),
    "config.json": (2927, "3762f1716fd8d7a1451ddf2e051c03b0a341e8adda4f1dbd0db0ae9777514e56"),
    "constants.npz": (53448, "7c011938effe41687a9af85107a31a040dfcf0fb3d0f048ec10f4fb65c1a8829"),
    "denoiser.onnx": (42661414, "b7621953291cfe05e695a9c0ff4255aa2f93239fc17c26627e18b7b6b8f72f0b"),
    "duration_predictor.onnx": (727809, "20fd7fa60006d0a48ee82e0451b3f920d2052588c083c756cce669f3947c0a68"),
    "reference_encoder.onnx": (10778145, "6746906bfe857969a2b1b6e9091f1d4a19d9f04af4e187844021272dad4dcd3a"),
    "speaker_encoder.onnx": (28303423, "a6ac6a63997761ae2997373e2ee1c47040854b4b759ea41ec48e4e42df0f4d73"),
    "text_encoder.onnx": (26519943, "204f02cccae1f16ccb2d3840f05721a37fe250b82cbd456337a0ccb49615e4bf"),
    "vector_estimator.onnx": (155132418, "c6c1d4398ca35d3ad1bd3f0459413d1b975d09e7f2f3a2b4493a7b92bbf6ce93"),
}

FILES = {
    "pnnbao-ump/VieNeu-TTS-v3-Turbo": TURBO,
    "pnnbao-ump/VieNeu-TTS-v3-Nano": NANO,
    "OpenMOSS-Team/MOSS-Audio-Tokenizer-Nano": CODEC,
}
