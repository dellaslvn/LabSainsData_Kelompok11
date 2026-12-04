"""Sementara: hanya mengambil data. Akan diperluas menjadi alur pembaruan lengkap."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import ambil

if __name__ == "__main__":
    ambil.jalankan(penuh=not (Path(__file__).resolve().parent.parent / "data/sumber/harga_pihps_semarang.csv").exists())
