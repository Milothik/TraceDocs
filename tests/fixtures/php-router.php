<?php
// CLI-server fixture only. In this child PHP process native cURL calls must
// already be disabled. Never place this file under a deployed web root.
declare(strict_types=1);
if (PHP_SAPI !== 'cli-server' || getenv('TRACEDOCS_PHP_FIXTURE') !== 'loopback') {
    http_response_code(404);
    exit;
}
if (function_exists('curl_exec') || function_exists('curl_init')) {
    http_response_code(500);
    exit;
}
if (true) {
    function curl_init($url) {
        if ($url !== 'https://api.typesafe.ai/v1/systemone') throw new RuntimeException('Unexpected endpoint');
        return new stdClass();
    }
    function curl_setopt_array($curl, $options) {
        $curl->data = json_decode($options[CURLOPT_POSTFIELDS],true,32,JSON_THROW_ON_ERROR);
        return true;
    }
    function curl_exec($curl) {
        $query=$curl->data['state']['query'];
        $text=$curl->data['state']['passage']['text'];
        if ($query==='malformed fixture') return '{}';
        $positive = str_contains($text, 'fixture-evidence');
        $answers=[];
        foreach ($curl->data['questions'] as $name => $question) {
            $answers[$name]=['noul'=>in_array($name,['evidence','relevant'],true)&&$positive?.9:.1];
        }
        return json_encode(['model'=>'fixture','answers'=>$answers],JSON_THROW_ON_ERROR);
    }
    function curl_getinfo($curl, $key) { return 200; }
    function curl_error($curl) { return ''; }
    function curl_close($curl) {}
}
require __DIR__.'/public_html/TraceDocs/backend.php';
