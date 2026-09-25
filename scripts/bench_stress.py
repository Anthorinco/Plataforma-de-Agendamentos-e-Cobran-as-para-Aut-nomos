import urllib.request
import time
import concurrent.futures
import json
import sys

api_key = sys.argv[3] if len(sys.argv) > 3 else ""
url = "http://127.0.0.1:8080/instance/fetchInstances"
headers = {"apikey": api_key}

def make_request(req_id):
    t0 = time.time()
    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=12) as response:
            code = response.getcode()
            t1 = time.time()
            return {"ok": code == 200, "latency_ms": (t1 - t0) * 1000, "code": code}
    except Exception as e:
        t1 = time.time()
        return {"ok": False, "latency_ms": (t1 - t0) * 1000, "error": str(type(e).__name__)}

def run_tier(concurrency, total_requests):
    t_start = time.time()
    results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=concurrency) as executor:
        futures = [executor.submit(make_request, i) for i in range(total_requests)]
        for f in concurrent.futures.as_completed(futures):
            results.append(f.result())
    t_total = time.time() - t_start

    successful = [r for r in results if r["ok"]]
    failed = [r for r in results if not r["ok"]]
    latencies = sorted([r["latency_ms"] for r in successful]) if successful else [0]
    
    p50 = latencies[int(len(latencies) * 0.50)] if latencies else 0
    p95 = latencies[int(len(latencies) * 0.95)] if latencies else 0
    p99 = latencies[int(len(latencies) * 0.99)] if latencies else 0
    avg = sum(latencies) / len(latencies) if latencies else 0
    rps = len(successful) / t_total if t_total > 0 else 0

    return {
        "concurrency": concurrency,
        "total": total_requests,
        "success_count": len(successful),
        "fail_count": len(failed),
        "total_time_s": round(t_total, 2),
        "rps": round(rps, 2),
        "avg_ms": round(avg, 1),
        "p50_ms": round(p50, 1),
        "p95_ms": round(p95, 1),
        "p99_ms": round(p99, 1),
    }

if __name__ == "__main__":
    tier_concurrency = int(sys.argv[1])
    tier_total = int(sys.argv[2])
    res = run_tier(tier_concurrency, tier_total)
    print(json.dumps(res))
