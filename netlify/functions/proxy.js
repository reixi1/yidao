const https = require('https');

// 易道 · YiDao — API 代理
// 前端统一通过 ?ep=/xxx 传入 aov.cc（命语）路径，代理负责 POST 转发并透传响应。
// 注意：aov.cc 公开接口无需 API Key，早期校验 key/path 的版本已废弃。
exports.handler = async (event) => {
    // CORS 预检：前端使用 POST
    if (event.httpMethod === 'OPTIONS') {
        return {
            statusCode: 200,
            headers: {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': 'Content-Type',
                'Access-Control-Allow-Methods': 'POST, OPTIONS'
            },
            body: ''
        };
    }

    const params = event.queryStringParameters || {};
    const ep = params.ep || '';
    if (!ep) {
        return {
            statusCode: 400,
            headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
            body: JSON.stringify({ ok: false, error: { message: '缺少 ep 参数' } })
        };
    }

    const body = event.body || '{}';

    return new Promise((resolve) => {
        const req = https.request({
            hostname: 'aov.cc',
            path: '/api/v1' + ep,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(body)
            }
        }, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => resolve({
                statusCode: 200,
                headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' },
                body: data
            }));
        });

        req.on('error', (err) => resolve({
            statusCode: 502,
            headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*' },
            body: JSON.stringify({ ok: false, error: { message: '上游请求失败：' + err.message } })
        }));

        req.write(body);
        req.end();
    });
};
