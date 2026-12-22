# Android arm64 benchmark binaries

These files are served same-origin so the Terminal's Scripts tab can fetch
them, push them to `/data/local/tmp/webadb/bench`, and run them without
depending on the device having curl/wget or a working GitHub connection.

| File | Tool | Source | License |
|---|---|---|---|
| `sysbench` | sysbench 1.0 (CPU + memory) | [Magisk-Modules-Repo/benchkit](https://github.com/Magisk-Modules-Repo/benchkit) `system/xbin/sysbench` | GPL-2.0 |
| `coremark` | CoreMark | [Magisk-Modules-Repo/benchkit](https://github.com/Magisk-Modules-Repo/benchkit) `system/xbin/coremark` | Apache-2.0 / CoreMark license |
| `fio` | fio | [Magisk-Modules-Repo/benchkit](https://github.com/Magisk-Modules-Repo/benchkit) `system/xbin/fio` | GPL-2.0 |
| `iperf3` | iperf3 3.22.2 | [davidBar-On/android-iperf3](https://github.com/davidBar-On/android-iperf3) `libs/arm64-v8a/iperf3.22.2` | BSD-3-Clause |

All four are Android NDK aarch64 builds (`/system/bin/linker64`). `fio`
needs `libz.so.1`; the launcher creates a symlink to the system `libz.so`
in the bench directory and runs it with `LD_LIBRARY_PATH` set.

`sysMonApp` (Qualcomm Hexagon DSP/NPU profiler) is **not** included: it is
part of the Qualcomm Hexagon SDK and is not redistributable. The NPU preset
looks for it on the device and prints instructions if it is missing.
