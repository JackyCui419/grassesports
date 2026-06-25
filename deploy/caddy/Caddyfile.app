{
  admin off
}

{$PRIMARY_DOMAIN} {
  encode gzip
  reverse_proxy web:80
}

www.{$PRIMARY_DOMAIN} {
  redir https://{$PRIMARY_DOMAIN}{uri} permanent
}

http://{$SERVER_IPV4} {
  encode gzip
  reverse_proxy web:80
}
