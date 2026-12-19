#!/usr/bin/env python3
"""抓行情資料，寫到 data/markets.json 和 data/stocks.json。

用法：python3 scripts/fetch.py
只用 Python 內建模組，不需要另外安裝套件。

資料來源
- 國外指數（道瓊、那斯達克、費半、日經、KOSPI）：Yahoo Finance
- 加權、櫃買指數與台股個股日線、月營收：FinMind
- 當日成交金額排行（決定要抓哪些個股）：證交所、櫃買中心公開資料

可調整
- TOP_N：抓成交金額前幾名的個股
- scripts/watchlist.txt：一行一個代號，不管排名一定會抓
- 環境變數 FINMIND_TOKEN：有 FinMind 帳號的話填入，可提高請求上限
"""
import json, os, sys, time, datetime, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
TOP_N = 100
HISTORY_DAYS = 800          # 往回抓幾個日曆天（約 540 個交易日）
UA = "Mozilla/5.0 (kite-fetch)"
TOKEN = os.environ.get("FINMIND_TOKEN", "")

YAHOO = {"dji": "^DJI", "ixic": "^IXIC", "sox": "^SOX", "n225": "^N225", "kospi": "^KS11"}
FINMIND_INDEX = {"twii": "TAIEX", "otc": "TPEx"}


def get(url, headers=None, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, **(headers or {})})
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # 網路不穩就重試
            last = e
            time.sleep(2 * (i + 1))
    raise last


def finmind(dataset, data_id, start):
    q = urllib.parse.urlencode({"dataset": dataset, "data_id": data_id, "start_date": start})
    h = {"Authorization": "Bearer " + TOKEN} if TOKEN else None
    d = get("https://api.finmindtrade.com/api/v4/data?" + q, h)
    if d.get("status") != 200:
        raise RuntimeError("FinMind %s %s: %s" % (dataset, data_id, d.get("msg")))
    return d["data"]


def yahoo(symbol):
    url = "https://query1.finance.yahoo.com/v8/finance/chart/%s?range=3y&interval=1d" % urllib.parse.quote(symbol)
    r = get(url)["chart"]["result"][0]
    off = r["meta"].get("gmtoffset", 0)
    q = r["indicators"]["quote"][0]
    dates, close, high, low = [], [], [], []
    for t, c, h, l in zip(r["timestamp"], q["close"], q["high"], q["low"]):
        if c is None:
            continue
        dates.append(datetime.datetime.utcfromtimestamp(t + off).strftime("%Y-%m-%d"))
        close.append(round(c, 2))
        high.append(round(h if h is not None else c, 2))
        low.append(round(l if l is not None else c, 2))
    return {"dates": dates, "close": close, "high": high, "low": low}


def num(s):
    try:
        return float(str(s).replace(",", ""))
    except ValueError:
        return 0.0


def top_stocks():
    """回傳成交金額前 TOP_N 名的 {代號: (名稱, 市場)}，只留四碼的一般股票。"""
    rows = []
    for r in get("https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL"):
        rows.append((r["Code"], r["Name"], "上市", num(r["TradeValue"])))
    for r in get("https://www.tpex.org.tw/openapi/v1/tpex_mainboard_quotes"):
        rows.append((r["SecuritiesCompanyCode"], r["CompanyName"], "上櫃", num(r["TransactionAmount"])))
    rows = [r for r in rows if len(r[0]) == 4 and r[0].isdigit() and not r[0].startswith("00")]
    names = {r[0]: (r[1], r[2]) for r in rows}
    rows.sort(key=lambda r: -r[3])
    picked = [r[0] for r in rows[:TOP_N]]
    wl = os.path.join(ROOT, "scripts", "watchlist.txt")
    if os.path.exists(wl):
        for line in open(wl, encoding="utf-8"):
            code = line.split("#")[0].strip()
            if code and code not in picked:
                picked.append(code)
    return [(c, *names.get(c, (c, ""))) for c in picked]


def fetch_stock(item, start, rev_start):
    code, name, mkt = item
    try:
        px = finmind("TaiwanStockPrice", code, start)
        px = [x for x in px if x["close"]]
        if len(px) < 60:
            return None
        out = {
            "code": code, "name": name, "mkt": mkt,
            "dates": [x["date"] for x in px],
            "c": [x["close"] for x in px],
            "h": [x["max"] or x["close"] for x in px],                # 最高、最低：算 MACD 用
            "l": [x["min"] or x["close"] for x in px],
            "a": [round(x["Trading_money"] / 1e8, 2) for x in px],   # 成交金額（億）
            "v": [round(x["Trading_Volume"] / 1000) for x in px],    # 成交量（張）
        }
        try:
            rev = finmind("TaiwanStockMonthRevenue", code, rev_start)
            by = {(x["revenue_year"], x["revenue_month"]): x["revenue"] for x in rev}
            yoy = []
            for (y, m) in sorted(by)[-3:]:
                base = by.get((y - 1, m))
                if base:
                    yoy.append({"month": "%d-%02d" % (y, m), "yoy": round(by[(y, m)] / base - 1, 4)})
            if yoy:
                out["rev"] = yoy
        except Exception as e:
            print("  營收抓不到 %s：%s" % (code, e), file=sys.stderr)
        return out
    except Exception as e:
        print("  個股抓不到 %s：%s" % (code, e), file=sys.stderr)
        return None


def main():
    os.makedirs(DATA, exist_ok=True)
    today = datetime.date.today()
    start = (today - datetime.timedelta(days=HISTORY_DAYS)).isoformat()
    rev_start = (today - datetime.timedelta(days=500)).isoformat()
    now = datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")

    # ---- 指數 ----
    mpath = os.path.join(DATA, "markets.json")
    old = json.load(open(mpath, encoding="utf-8"))["markets"] if os.path.exists(mpath) else {}
    markets = {}
    for mid, did in FINMIND_INDEX.items():
        rows = finmind("TaiwanStockPrice", did, start)      # 這兩個抓不到就整個失敗，不寫檔
        markets[mid] = {"dates": [x["date"] for x in rows], "close": [x["close"] for x in rows],
                        "high": [x["max"] or x["close"] for x in rows], "low": [x["min"] or x["close"] for x in rows]}
    for mid, sym in YAHOO.items():
        try:
            markets[mid] = yahoo(sym)
        except Exception as e:
            print("指數抓不到 %s：%s（沿用舊資料）" % (sym, e), file=sys.stderr)
            if mid in old:
                markets[mid] = old[mid]
    cal = markets["twii"]["dates"]
    json.dump({"updated": now, "date": cal[-1], "markets": markets},
              open(mpath, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("指數：%d 個，最新 %s" % (len(markets), cal[-1]))

    # ---- 個股 ----
    items = top_stocks()
    spath = os.path.join(DATA, "stocks.json")
    prev = {}
    if os.path.exists(spath):                # 這次抓不到的個股沿用上一次的資料，名單不會因為請求上限而變短
        od = json.load(open(spath, encoding="utf-8"))
        for s in od["stocks"]:
            if "dates" not in s:
                s["dates"] = od["cal"][-s.pop("n"):]
            prev[s["code"]] = s
    with ThreadPoolExecutor(max_workers=4) as ex:
        got = list(ex.map(lambda it: fetch_stock(it, start, rev_start), items))
    stocks, fresh = [], 0
    for it, s in zip(items, got):
        if s:
            fresh += 1
            stocks.append(s)
        elif it[0] in prev:
            stocks.append(prev[it[0]])
    print("個股：這次抓到 %d／%d 檔，其餘沿用舊資料" % (fresh, len(items)))
    if len(stocks) < len(items) * 0.6:
        sys.exit("個股只有 %d／%d 檔有資料，可能碰到請求上限，這次不更新個股檔" % (len(stocks), len(items)))
    for s in stocks:                       # 日期和大盤行事曆尾端相同就省略，檔案比較小
        n = len(s["dates"])
        if s["dates"] == cal[-n:]:
            s["n"] = n
            del s["dates"]
    json.dump({"updated": now, "date": cal[-1], "cal": cal, "stocks": stocks},
              open(spath, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("個股：%d 檔" % len(stocks))


if __name__ == "__main__":
    main()
