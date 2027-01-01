-- One row per request, regardless of how many partial receipts were posted.
WITH receipts AS (
 SELECT id, SUM(units) AS units FROM events WHERE action='入库' GROUP BY id
), audit AS (
 SELECT r.*, COALESCE(x.units,0) AS actual,
 CASE WHEN po<>'' THEN price*qty ELSE 0 END AS ordered
 FROM requests r LEFT JOIN receipts x USING(id)
)
SELECT dept AS 部门, COUNT(*) AS 申请数,
 SUM(CASE WHEN status<>'已驳回' THEN price*qty ELSE 0 END)/100.0 AS 占用预算,
 SUM(ordered)/100.0 AS 已下单,
 SUM(price*actual)/100.0 AS 已入库,
 SUM(ordered-price*actual)/100.0 AS 待收货,
 SUM(CASE WHEN actual<>received OR actual>qty OR (actual>0 AND po='') THEN 1 ELSE 0 END) AS 异常单数
FROM audit GROUP BY dept ORDER BY dept;
