-- Public aggregate at cutover, 2026-12-22 23:00 Asia/Shanghai.
INSERT INTO buckets(hour, course, answers)
VALUES (-1, 'network', 4), (499431, 'network', 4)
ON CONFLICT(hour, course) DO NOTHING;
