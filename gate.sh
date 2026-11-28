ok=1
check() { got=$(md5sum parts/$1 | cut -d' ' -f1); if [ "$got" != "$2" ]; then echo "BAD $1  got $got"; ok=0; fi; }
check p00 ef72a696d362cdc40e102fd0a366bd96
check p01 eef657836b27dd9a7f04298e05c5a684
check p02 f0af627831555e94fdea8eaf69424a7d
check p03 ce3ef5ed1e54dd9e83af078c9262bdfa
check p04 e7145fb5a634359026bcb9f84985effe
check p05 25a7653691c1538a3b6532f166e51644
check p06 42b7f0d779fc6a2bb781465e5b39d231
check p07 cc71eca63715235a4404fd1def5d885d
if [ $ok != 1 ]; then echo "stop: one part is wrong, re-paste it"; exit 1; fi
cat parts/p0[0-7] | base64 -d > p62.txz
echo "package bytes: $(wc -c < p62.txz)"
echo "package md5: $(md5sum p62.txz | cut -d' ' -f1)"
