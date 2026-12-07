const https = require('https');

exports.handler = async (event) => {
    if (event.httpMethod === 'OPTIONS') {
        return {
            statusCode: 200,
            headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET' },
            body: ''
        };
    }

    const params = event.queryStringParameters || {};
    const apiPath = params.path;
    const key = params.key;

    if (!key) {
        return { statusCode: 400, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ code: -1, msg: '缺少 API Key' }) };
    }
    if (!apiPath) {
        return { statusCode: 400, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ code: -1, msg: '缺少 API 路径' }) };
    }

    // ═══════════════════════════════════
    //  TAROT → aov.cc（t1qq 没有塔罗接口）
    // ═══════════════════════════════════
    if (apiPath === 'tarot') {
        const spreadMap = { '1': 'single', '3': 'three', '5': 'love', 'love': 'love', 'career': 'career', 'celtic': 'celtic', 'decision': 'decision' };
        const spreadType = spreadMap[params.type] || 'three';
        const aovBody = JSON.stringify({ spreadType, responseMode: 'summary' });

        return new Promise((resolve) => {
            const req = https.request({
                hostname: 'aov.cc',
                path: '/api/v1/divination/tarot',
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(aovBody) }
            }, (res) => {
                let data = '';
                res.on('data', c => data += c);
                res.on('end', () => {
                    try {
                        const parsed = JSON.parse(data);
                        if (!parsed.ok) throw new Error(parsed.error?.message || 'aov.cc 异常');

                        // 提取牌名
                        let names = [];
                        const raw = parsed.data;

                        // 尝试常见结构
                        const arrays = [
                            raw?.cards, raw?.result, raw?.draw, raw?.list,
                            raw?.spread?.cards, raw?.cards?.list
                        ];
                        for (const arr of arrays) {
                            if (Array.isArray(arr) && arr.length) {
                                names = arr.map(c => typeof c === 'object' ? (c.name || c.title || c.cardName || c.card || c.n || '') : String(c)).filter(Boolean);
                                if (names.length) break;
                            }
                        }

                        // 兜底：从整个响应文本中扫描已知牌名
                        if (!names.length) {
                            const str = JSON.stringify(parsed);
                            ['愚者','魔术师','女祭司','皇后','皇帝','教皇','恋人','战车','力量','隐者',
                             '命运之轮','正义','倒吊人','死神','节制','恶魔','塔','星星','月亮','太阳','审判','世界']
                            .forEach(n => { if (str.includes(n) && !names.includes(n)) names.push(n); });
                        }

                        resolve({
                            statusCode: 200,
                            headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
                            body: JSON.stringify({ code: 200, data: names.join(','), msg: 'success', time: new Date().toLocaleString('zh-CN') })
                        });
                    } catch (e) {
                        resolve({
                            statusCode: 200,
                            headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
                            body: JSON.stringify({ code: -1, msg: '塔罗解析失败：' + e.message })
                        });
                    }
                });
            });
            req.on('error', err => resolve({
                statusCode: 500,
                headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
                body: JSON.stringify({ code: -1, msg: '塔罗请求失败：' + err.message })
            }));
            req.write(aovBody);
            req.end();
        });
    }

    // ═══════════════════════════════════
    //  其余模块 → t1qq（不变）
    // ═══════════════════════════════════
    const fp = { ...params };
    delete fp.path;
    const qs = Object.entries(fp).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
    const url = `https://api.t1qq.com/api/tool/${apiPath}?${qs}`;

    return new Promise((resolve) => {
        https.get(url, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve({
                statusCode: 200,
                headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
                body: data
            }));
        }).on('error', (err) => resolve({
            statusCode: 500,
            headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
            body: JSON.stringify({ code: -1, msg: '请求失败：' + err.message })
        }));
    });
};