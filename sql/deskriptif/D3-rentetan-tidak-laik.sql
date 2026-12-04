-- D3. Berapa lama rentetan hari tidak laik (waspada atau bahaya) terpanjang? Sepuluh rentetan terpanjang.
WITH t AS (
    SELECT tanggal, status <> 'Laik' AS buruk,
           tanggal - INTERVAL (ROW_NUMBER() OVER (PARTITION BY status <> 'Laik' ORDER BY tanggal)) DAY AS grup
    FROM kondisi_harian
)
SELECT MIN(tanggal)::DATE AS mulai, MAX(tanggal)::DATE AS selesai, COUNT(*) AS lama_hari
FROM t WHERE buruk
GROUP BY grup
ORDER BY lama_hari DESC, mulai DESC
LIMIT 10;
