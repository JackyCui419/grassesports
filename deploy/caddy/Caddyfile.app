{
  admin off
}

http://{$PRIMARY_DOMAIN} {
  encode gzip
  reverse_proxy web:80
}

http://www.{$PRIMARY_DOMAIN} {
  redir http://{$PRIMARY_DOMAIN}{uri} permanent
}

http://{$SERVER_IPV4} {
  encode gzip
  reverse_proxy web:80
}
